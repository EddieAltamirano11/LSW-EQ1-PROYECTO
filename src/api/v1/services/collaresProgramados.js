import boom from '@hapi/boom';
import mongoose from 'mongoose';
import { createHash, randomUUID } from 'node:crypto';
import { obtenerSesionBursatil } from './cadenaOpciones.service.js';
import { coberturas } from './coberturas.service.js';
import { getBrokerAccount, getBrokerPositions, getBrokerOrders } from './broker.service.js';
import { assertBrokerAndDatabasesReadiness } from './preflight.service.js';

const MINUTO = 60_000;
const hash = (valor) => createHash('sha256').update(valor).digest('hex');
export const BROKERS_PROGRAMABLES = ['WEBULL', 'IBKR'];
// Cada broker tiene su propio entorno (credenciales/cuenta): una solicitud solo se procesa con el entorno que la creó.
const entorno = (broker = 'WEBULL') =>
  hash(
    JSON.stringify(
      broker === 'IBKR'
        ? ['IBKR', process.env.IBKR_TWS_HOST, process.env.IBKR_TWS_PORT, process.env.IBKR_ACCOUNT_ID]
        : [
            process.env.WEBULL_ENDPOINT || 'api.sandbox.webull.com',
            process.env.WEBULL_APP_KEY,
            process.env.WEBULL_ACCOUNT_ID,
          ],
    ),
  );
// Las solicitudes anteriores a IBKR no guardaban broker: son de Webull.
const delBroker = (broker) => (broker === 'WEBULL' ? { broker: { $in: ['WEBULL', null] } } : { broker });
const nombreBroker = (broker) => (broker === 'IBKR' ? 'IBKR' : 'Webull');
// Webull envía el Put y el combo COVERED_STOCK; IBKR envía Put, acciones y Call por separado.
const PATAS = { WEBULL: ['HEDGE_FLOOR', 'COVERED_STOCK'], IBKR: ['HEDGE_FLOOR', 'UNDERLYING', 'FINANCE_CEILING'] };
function exigirBroker(broker) {
  if (!BROKERS_PROGRAMABLES.includes(broker)) throw boom.badRequest('La programación admite WEBULL o IBKR.');
  return broker;
}
const idCuenta = (cuenta) => cuenta.internalAccountId || cuenta.accountId;
const opciones = { writeConcern: { w: 'majority' } };
function almacen() {
  if (mongoose.connection.readyState !== 1)
    throw boom.serverUnavailable('La cola de programación requiere conexión a MongoDB.');
  return mongoose.connection.db.collection('collares_programados', opciones);
}
function cantidadEnCartera(posiciones, symbol, broker = 'WEBULL') {
  const filas = posiciones.filter((p) => p.symbol === symbol);
  if (filas.some((p) => !Number.isFinite(p.equityQty)))
    throw boom.badGateway(`${nombreBroker(broker)} no confirmó la tenencia de acciones.`);
  return filas.reduce((total, p) => total + p.equityQty, 0);
}

export function validarSolicitud(body = {}) {
  const { symbol, putContractSymbol, callContractSymbol, maxTotal, requestId } = body;
  if (
    typeof symbol !== 'string' ||
    !/^[A-Z][A-Z0-9.]{0,5}$/.test(symbol) ||
    !Number.isSafeInteger(Math.round(maxTotal * 100)) ||
    typeof maxTotal !== 'number' ||
    maxTotal <= 0 ||
    !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(requestId)
  )
    throw boom.badRequest('Indica símbolo, límite total en USD e identificador de solicitud válidos.');
  const contrato = (occ, lado) => {
    const m = typeof occ === 'string' && /^([A-Z0-9.]+)(\d{6})([CP])(\d{8})$/.exec(occ);
    if (!m || m[1] !== symbol || m[3] !== lado)
      throw boom.badRequest('Los contratos deben corresponder al símbolo y al tipo seleccionado.');
    return m[2];
  };
  if (contrato(putContractSymbol, 'P') !== contrato(callContractSymbol, 'C'))
    throw boom.badRequest('Los vencimientos deben coincidir.');
  return { symbol, putContractSymbol, callContractSymbol, maxTotal };
}

const campos = {
  owner: 0,
  environment: 0,
  account: 0,
  initialShares: 0,
  lease: 0,
  nextCheck: 0,
  attempt: 0,
  reservation: 0,
};
export async function programar(body, owner, dbTarget, deps = {}, broker = 'WEBULL') {
  exigirBroker(broker);
  const intent = validarSolicitud(body);
  const col = almacen();
  const _id = hash(owner + ':' + body.requestId);
  const previo = await col.findOne({ _id });
  if (previo) {
    if (previo.environment !== entorno(broker) || (previo.broker ?? 'WEBULL') !== broker || previo.dbTarget !== dbTarget
      || Object.entries(intent).some(([k, v]) => previo[k] !== v))
      throw boom.conflict('El identificador ya corresponde a otra solicitud.');
    return col.findOne({ _id }, { projection: campos });
  }
  const ahora = Date.now();
  const calendario = await (deps.calendar ?? obtenerSesionBursatil)(ahora, AbortSignal.timeout(15000));
  const siguiente = calendario.sessions.find((s) => s.open > ahora);
  if (!siguiente) throw boom.serverUnavailable('No se pudo determinar la próxima apertura.');
  const [cuenta, posiciones] = await Promise.all([
    (deps.account ?? getBrokerAccount)(broker),
    (deps.positions ?? getBrokerPositions)(broker),
  ]);
  if (!idCuenta(cuenta)) throw boom.badGateway(`${nombreBroker(broker)} no confirmó la cuenta.`);
  await col.createIndex(
    { reservation: 1 },
    { unique: true, partialFilterExpression: { reservation: { $type: 'string' } } },
  );
  await col.createIndex({environment:1,status:1,open:1});
  const expira = '20' + intent.putContractSymbol.slice(-15, -9);
  if (expira < siguiente.date.replaceAll('-', ''))
    throw boom.badRequest('Los contratos vencen antes de la sesión programada.');
  const reservation = hash(
    JSON.stringify([
      entorno(broker),
      idCuenta(cuenta),
      siguiente.open,
      intent.putContractSymbol,
      intent.callContractSymbol,
      owner,
    ]),
  );
  const datos = {
    reservation,
    ...intent,
    owner,
    dbTarget,
    broker,
    environment: entorno(broker),
    account: idCuenta(cuenta),
    initialShares: cantidadEnCartera(posiciones, intent.symbol, broker),
    status: 'PENDIENTE',
    open: new Date(siguiente.open),
    close: new Date(siguiente.close),
    nextCheck: new Date(siguiente.open),
    ids: Object.fromEntries(PATAS[broker].map((rol) => [rol, randomUUID().replaceAll('-', '')])),
  };
  try {
    await col.insertOne({ _id, ...datos });
  } catch (e) {
    if (e.code !== 11000) throw e;
    if (await col.findOne({ _id })) return programar(body, owner, dbTarget, deps, broker);
    throw boom.conflict(
      'Ya existe una solicitud para estos contratos y sesión. Revisa su estado antes de programar otra.',
    );
  }
  return col.findOne({ _id }, { projection: campos });
}
export function listar(owner, dbTarget, broker = 'WEBULL') {
  exigirBroker(broker);
  return almacen()
    .find({ owner, dbTarget, environment: entorno(broker), ...delBroker(broker) }, { projection: campos })
    .sort({ open: -1 })
    .limit(100)
    .toArray();
}
export async function cancelar(id, owner, dbTarget, broker = 'WEBULL') {
  exigirBroker(broker);
  const cambio = await almacen().updateOne(
    { _id: id, owner, dbTarget, environment: entorno(broker), ...delBroker(broker), status: { $in: ['PENDIENTE', 'VALIDANDO'] } },
    { $set: { status: 'CANCELADA' }, $unset: { reservation: '' } },
  );
  if (!cambio.modifiedCount) throw boom.conflict('La solicitud ya no está pendiente de envío.');
}

// Costo neto en USD con los límites que recibirá el broker. Las opciones (y el combo COVERED_STOCK, cotizado por acción)
// cuentan × 100 por contrato; las acciones, por unidad. El Call vendido por separado es un crédito y resta.
export function costoTotal(patas) {
  return patas.reduce((total, { orden }) => {
    const porUnidad = orden.instrumentType === 'EQUITY' ? 1 : 100;
    const credito = orden.side === 'sell' && orden.strategy !== 'COVERED_STOCK';
    return total + (credito ? -1 : 1) * Math.round(orden.limitPrice * 100) * orden.qty * porUnidad / 100;
  }, 0);
}

export function validarLimites(job, { patas, put, call }, cuenta, posiciones, ahora) {
  if (ahora < +job.open || ahora >= +job.close) throw boom.conflict('La sesión autorizada terminó.');
  if (idCuenta(cuenta) !== job.account || cantidadEnCartera(posiciones, job.symbol, job.broker) !== job.initialShares)
    throw boom.conflict(
      'Cambió la cuenta o la tenencia. Revisa la cobertura antes de autorizar otra solicitud.',
    );
  if (put.symbol !== job.putContractSymbol || call.symbol !== job.callContractSymbol)
    throw boom.conflict('Los contratos cambiaron.');
  if (
    ![put, call].every(
      (c) => Number.isFinite(c.at) && c.at >= +job.open && c.at <= ahora && ahora - c.at <= 20 * MINUTO,
    )
  )
    throw boom.serverUnavailable('Aún faltan cotizaciones recientes de esta sesión.');
  const total = costoTotal(patas);
  if (patas.some((p) => !(p.orden.limitPrice > 0)))
    throw boom.conflict('El precio límite de una pata dejó de ser válido.');
  if (!(total > 0) || total > job.maxTotal || total > cuenta.buyingPower)
    throw boom.conflict('El costo total supera el límite autorizado o el poder de compra.');
}

export async function procesar(col = almacen(), deps = {}, broker = 'WEBULL') {
  const ahora = new Date();
  const environment = entorno(broker);
  const propio = { environment, ...delBroker(broker) };
  await col.updateMany(
    { ...propio, status: { $in: ['PENDIENTE', 'VALIDANDO'] }, close: { $lte: ahora } },
    { $set: { status: 'VENCIDA' } },
  );
  // Un proceso caído después de reservar los envíos puede haber colocado una o ambas órdenes.
  // Nunca se vuelve a reservar ese trabajo. Se consultan ambas claves de cliente para conciliación.
  const incierta = await col.findOneAndUpdate(
    { ...propio, status: 'ENVIANDO', lease: { $lte: ahora } },
    {
      $set: {
        status: 'CONCILIAR',
        message: `Envío interrumpido. Verifica las referencias de cada pata en ${nombreBroker(broker)} antes de actuar.`,
      },
    },
    { returnDocument: 'after' },
  );
  if (incierta) {
    try {
      const libro = await (deps.orders ?? getBrokerOrders)('all', broker);
      const vistas = libro.filter((o) => Object.values(incierta.ids).includes(o.clientOrderId));
      await col.updateOne(
        { _id: incierta._id, status: 'CONCILIAR' },
        {
          $set: { orders: vistas.map((o) => ({ orderId: o.id, status: o.status, filledQty: o.filledQty })) },
        },
      );
    } catch {
      /* Las claves de conciliación quedan disponibles en la solicitud. */
    }
  }
  const job = await col.findOneAndUpdate(
    {
      ...propio,
      open: { $lte: ahora },
      close: { $gt: ahora },
      $or: [
        { status: 'PENDIENTE', nextCheck: { $lte: ahora } },
        { status: 'VALIDANDO', lease: { $lte: ahora } },
      ],
    },
    { $set: { status: 'VALIDANDO', lease: new Date(+ahora + 5 * MINUTO), attempt: randomUUID() } },
    { sort: { open: 1 }, returnDocument: 'after' },
  );
  if (!job) return;
  const claim = { _id: job._id, attempt: job.attempt };
  let enviando = false;
  try {
    await (deps.preflight ?? assertBrokerAndDatabasesReadiness)({ broker, dbTarget: job.dbTarget });
    const resultado = await (deps.execute ?? coberturas.autoCollar)(
      {
        symbol: job.symbol,
        broker,
        sharesCount: 100,
        putContractSymbol: job.putContractSymbol,
        callContractSymbol: job.callContractSymbol,
      },
      job.dbTarget,
      {
        ids: job.ids,
        antesDeEnviar: async (precios) => {
          const cuenta = await (deps.account ?? getBrokerAccount)(broker);
          const posiciones = await (deps.positions ?? getBrokerPositions)(broker);
          validarLimites(job, precios, cuenta, posiciones, Date.now());
          const cambio = await col.updateOne(
            { ...claim, status: 'VALIDANDO', close: { $gt: new Date() } },
            { $set: { status: 'ENVIANDO', lease: new Date(Date.now() + 10 * MINUTO) } },
          );
          if (!cambio.modifiedCount) throw boom.conflict('La solicitud cambió durante la validación.');
          enviando = true;
        },
      },
    );
    await col.updateOne(
      { ...claim, status: 'ENVIANDO' },
      { $set: { status: 'ACEPTADA', message: resultado.message, orders: resultado.orders } },
    );
  } catch (error) {
    const status = error.output?.statusCode;
    const retry = !enviando && status === 503;
    await col.updateOne(
      { ...claim, status: enviando ? 'ENVIANDO' : 'VALIDANDO' },
      {
        ...(!enviando && !retry ? { $unset: { reservation: '' } } : {}),
        $set: {
          status: enviando ? 'CONCILIAR' : retry ? 'PENDIENTE' : 'REVISAR',
          message: error.message,
          orders: error.output?.payload?.orders ?? [],
          nextCheck: new Date(Date.now() + MINUTO),
        },
      },
    );
  }
}

export function iniciarProgramador() {
  let trabajando = false;
  const tick = async () => {
    if (trabajando || mongoose.connection.readyState !== 1) return;
    trabajando = true;
    try {
      // Un broker caído no detiene la cola del otro.
      for (const broker of BROKERS_PROGRAMABLES) {
        try {
          await procesar(undefined, {}, broker);
        } catch (error) {
          console.warn(`Programador ${nombreBroker(broker)}:`, error.message);
        }
      }
    } finally {
      trabajando = false;
    }
  };
  const timer = setInterval(tick, 30_000);
  timer.unref();
  return timer;
}
