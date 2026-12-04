import { test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import {
  procesar,
  programar,
  cancelar,
  costoTotal,
  validarLimites,
  validarSolicitud,
} from '../src/api/v2/services/collaresProgramados.js';

const intent = {
  symbol: 'META',
  putContractSymbol: 'META301220P00200000',
  callContractSymbol: 'META301220C00300000',
  maxTotal: 24000,
  requestId: randomUUID(),
};
const cuenta = { internalAccountId: 'prueba', buyingPower: 50000 };
function precios(t = Date.now()) {
  return {
    put: { symbol: intent.putContractSymbol, at: t },
    call: { symbol: intent.callContractSymbol, at: t },
    patas: [{ orden: { limitPrice: 4, qty: 1 } }, { orden: { limitPrice: 230, qty: 1 } }],
  };
}
test('Autorización nocturna fija contratos, cuenta, tenencia, vigencia y costo de las dos órdenes', () => {
  const t = Date.now(),
    job = {
      ...intent,
      account: 'prueba',
      initialShares: 0,
      open: new Date(t - 1000),
      close: new Date(t + 5000),
    };
  validarSolicitud(intent);
  validarLimites(job, precios(t), cuenta, [], t);
  assert.throws(() => validarSolicitud({ ...intent, callContractSymbol: 'AAPL301220C00300000' }));
  assert.throws(() => validarLimites({ ...job, maxTotal: 23399 }, precios(t), cuenta, [], t));
  assert.throws(() => validarLimites(job, precios(t - 5000), cuenta, [], t));
  assert.throws(() => validarLimites(job, precios(t), cuenta, [{ symbol: 'META', equityQty: 100 }], t));
  assert.throws(() => validarLimites(job, precios(t), { ...cuenta, buyingPower: 100 }, [], t));
  assert.throws(() => validarLimites(job, precios(t), cuenta, [], t + 5000));
});
test(
  'Cola Mongo aislada: doble envío, cancelación, concurrencia y recuperación tras interrumpir un envío',
  { skip: !process.env.COLLAR_TEST_MONGO },
  async () => {
    const url = new URL(process.env.COLLAR_TEST_MONGO);
    assert.equal(url.hostname, '127.0.0.1');
    await mongoose.connect(url.href, { dbName: 'collar_test_' + randomUUID().replaceAll('-', '') });
    try {
      const col = mongoose.connection.db.collection('collares_programados');
      const open = Date.now() + 30000;
      const deps = {
        calendar: async () => ({
          sessions: [{ open, close: open + 3600000, date: new Date(open).toISOString().slice(0, 10) }],
        }),
        account: async () => cuenta,
        positions: async () => [],
        preflight: async () => {},
      };
      const crear = (requestId) => programar({ ...intent, requestId }, 'usuario', 'mongodb', deps);
      const [a, b] = await Promise.all([crear(intent.requestId), crear(intent.requestId)]);
      assert.equal(a._id, b._id);
      await assert.rejects(crear(randomUUID()), /Ya existe/);
      await assert.rejects(cancelar(a._id, 'otro', 'mongodb'));
      await cancelar(a._id, 'usuario', 'mongodb');
      const c = await crear(randomUUID());
      const activa = () =>
        col.updateOne(
          { _id: c._id },
          { $set: { open: new Date(Date.now() - 2000), nextCheck: new Date(0) } },
        );
      await activa();
      let envios = 0;
      deps.execute = async (params, db, guard) => {
        await guard.antesDeEnviar(precios());
        envios++;
        return { message: 'ok', orders: [] };
      };
      await Promise.all([procesar(col, deps), procesar(col, deps)]);
      assert.equal(envios, 1);
      assert.equal((await col.findOne({ _id: c._id })).status, 'ACEPTADA');
      await col.updateOne({ _id: c._id }, { $set: { status: 'ENVIANDO', lease: new Date(0) } });
      deps.orders = async () => [
        { clientOrderId: c.ids.HEDGE_FLOOR, id: '1', status: 'filled', filledQty: 1 },
      ];
      await procesar(col, deps);
      const final = await col.findOne({ _id: c._id });
      assert.equal(final.status, 'CONCILIAR');
      assert.equal(final.orders[0].orderId, '1');
      assert.equal(envios, 1);
    } finally {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  },
);

test('IBKR: el costo autorizado suma Put y acciones y resta el Call vendido por separado', () => {
  const t = Date.now();
  const patasIbkr = [
    { orden: { instrumentType: 'OPTION', side: 'buy', limitPrice: 4, qty: 1 } },
    { orden: { instrumentType: 'EQUITY', side: 'buy', limitPrice: 250, qty: 100 } },
    { orden: { instrumentType: 'OPTION', side: 'sell', limitPrice: 3.5, qty: 1 } },
  ];
  assert.equal(costoTotal(patasIbkr), 400 + 25000 - 350);
  // Webull: el combo COVERED_STOCK es un débito neto por acción aunque su lado sea sell.
  assert.equal(costoTotal([{ orden: { instrumentType: 'OPTION', side: 'buy', limitPrice: 4, qty: 1 } },
    { orden: { instrumentType: 'OPTION', strategy: 'COVERED_STOCK', side: 'sell', limitPrice: 246.5, qty: 1 } }]), 400 + 24650);
  const job = { ...intent, broker: 'IBKR', maxTotal: 25050, account: 'DU1', initialShares: 300,
    open: new Date(t - 1000), close: new Date(t + 5000) };
  const precio = { put: { symbol: intent.putContractSymbol, at: t }, call: { symbol: intent.callContractSymbol, at: t }, patas: patasIbkr };
  const cuentaIbkr = { accountId: 'DU1', buyingPower: 100000 };
  validarLimites(job, precio, cuentaIbkr, [{ symbol: 'META', equityQty: 300 }], t);
  assert.throws(() => validarLimites({ ...job, maxTotal: 25000 }, precio, cuentaIbkr, [{ symbol: 'META', equityQty: 300 }], t), /límite autorizado/);
  assert.throws(() => validarLimites(job, precio, cuentaIbkr, [{ symbol: 'META', equityQty: 400 }], t), /tenencia/);
});
