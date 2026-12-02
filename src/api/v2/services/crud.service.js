import boom from '@hapi/boom';
import * as subyacentes from '../../v1/services/underlying.service.js';
import * as coberturas from '../../v1/services/hedging.service.js';
import { bitacoraStore } from '../bitacora/bitacora.store.js';

// Microservicio CRUD único: la entidad y el proceso llegan como parámetros (?entity=&ProcessType=)
// y se resuelven en un catálogo Map<entidad, Map<proceso, manejador>>. Así un solo endpoint
// sustituye a las rutas REST individuales de cada entidad sin duplicar la lógica de los servicios v1.

export const PROCESS_TYPES = ['GetAll', 'GetOne', 'AddOne', 'AddMany', 'UpdateOne', 'DeleteOne', 'DeleteMany'];
const ESTADOS_COBERTURA = ['ACTIVE', 'PARTIALLY_EXECUTED', 'CLOSED', 'EXPIRED'];

function exigir(valor, nombre) {
  if (valor === undefined || valor === null || valor === '') throw boom.badRequest(`El parámetro ${nombre} es obligatorio para este proceso.`);
  return valor;
}

function arregloNoVacio(valor, descripcion) {
  if (!Array.isArray(valor) || valor.length === 0) throw boom.badRequest(`Se espera ${descripcion}.`);
  return valor;
}

const json = valor => (valor && typeof valor.toJSON === 'function' ? valor.toJSON() : valor);
const lista = valor => (Array.isArray(valor) ? valor.map(json) : [json(valor)]);

// Solo se permiten cambios administrativos de la cobertura; las patas tienen su propia entidad.
// En MongoDB se usa la ruta punteada para no reemplazar el subdocumento underlying completo.
function cambiosDeCobertura(body = {}, db = 'mongodb') {
  const cambios = {};
  if (body.status !== undefined) {
    if (!ESTADOS_COBERTURA.includes(body.status)) throw boom.badRequest(`status debe ser uno de: ${ESTADOS_COBERTURA.join(', ')}.`);
    cambios.status = body.status;
  }
  if (body.portfolioId !== undefined) cambios.portfolioId = String(body.portfolioId).trim();
  if (body.sharesCount !== undefined) {
    const acciones = Number(body.sharesCount);
    if (!Number.isInteger(acciones) || acciones <= 0) throw boom.badRequest('sharesCount debe ser un entero mayor que cero.');
    if (db === 'supabase') cambios.underlying = { sharesCount: acciones };
    else cambios['underlying.sharesCount'] = acciones;
  }
  if (!Object.keys(cambios).length) throw boom.badRequest('Indica al menos status, portfolioId o sharesCount.');
  return cambios;
}

export function createCatalogo({ underlying = subyacentes, hedging = coberturas, bitacora = bitacoraStore } = {}) {
  return new Map([
    ['subyacentes', new Map([
      ['GetAll', ({ db }) => underlying.listUnderlyings(db)],
      ['GetOne', ({ db, q }) => (q.symbol ? underlying.getUnderlyingBySymbol(q.symbol, db) : underlying.getUnderlyingById(exigir(q.id, 'id'), db))],
      ['AddOne', ({ db, body }) => {
        if (!body?.symbol || !body?.companyName || !(Number(body.spotPrice) > 0)) {
          throw boom.badRequest('symbol, companyName y spotPrice (> 0) son obligatorios.');
        }
        return underlying.createUnderlying({ ...body, symbol: String(body.symbol).toUpperCase(), spotPrice: Number(body.spotPrice) }, db);
      }],
      ['AddMany', ({ db, body }) => underlying.createUnderlyingsBatch(arregloNoVacio(body, 'un arreglo no vacío de subyacentes'), db)],
      ['UpdateOne', ({ db, q, body }) => underlying.updateUnderlying(exigir(q.id, 'id'), body, db)],
      ['DeleteOne', ({ db, q }) => underlying.deleteUnderlying(exigir(q.id, 'id'), db)],
    ])],
    ['coberturas', new Map([
      ['GetAll', ({ db, q }) => hedging.listStrategies(q.status ? { status: q.status } : {}, db)],
      ['GetOne', ({ db, q }) => hedging.getStrategyById(exigir(q.id, 'id'), db)],
      // Registro sin ejecutar órdenes; para ejecutar en el broker se usan /hedging/auto-collar y /hedging/protective-put.
      ['AddOne', ({ db, body }) => {
        const payload = { ...body, executeOrders: false };
        if (body?.strategyType === 'PROTECTIVE_PUT') return hedging.createProtectivePut(payload, db);
        if (body?.strategyType === 'COLLAR') return hedging.createCollarSpread(payload, db);
        throw boom.badRequest('strategyType debe ser PROTECTIVE_PUT o COLLAR.');
      }],
      ['UpdateOne', ({ db, q, body }) => hedging.updateStrategy(exigir(q.id, 'id'), cambiosDeCobertura(body, db), db)],
      ['DeleteOne', ({ db, q }) => hedging.deleteStrategy(exigir(q.id, 'id'), db)],
      ['DeleteMany', async ({ db, body }) => {
        const ids = arregloNoVacio(body?.ids, 'ids: un arreglo no vacío de identificadores');
        const eliminadas = [];
        for (const id of ids) eliminadas.push(await hedging.deleteStrategy(id, db));
        return eliminadas;
      }],
    ])],
    ['patas', new Map([
      ['GetAll', ({ db, q }) => hedging.getLegsList(exigir(q.id, 'id'), db)],
      ['GetOne', ({ db, q }) => hedging.getLegById(exigir(q.id, 'id'), exigir(q.legId, 'legId'), db)],
      ['AddOne', ({ db, q, body }) => hedging.addSingleLeg(exigir(q.id, 'id'), body, db)],
      ['AddMany', ({ db, q, body }) => hedging.addLegsBatch(exigir(q.id, 'id'), body, db)],
      ['UpdateOne', ({ db, q, body }) => hedging.updateSingleLeg(exigir(q.id, 'id'), exigir(q.legId, 'legId'), body, db)],
      ['DeleteOne', ({ db, q }) => hedging.deleteSingleLeg(exigir(q.id, 'id'), exigir(q.legId, 'legId'), db)],
      ['DeleteMany', ({ db, q, body }) => hedging.deleteLegsBatch(exigir(q.id, 'id'), body?.legIds, db)],
    ])],
    ['bitacora', new Map([
      ['GetAll', ({ db, q }) => bitacora.consultar(db, {
        limit: Math.min(Number(q.limit) || 50, 200),
        entity: q.filterEntity,
        success: q.success === undefined ? undefined : q.success === 'true',
      })],
    ])],
  ]);
}

export function resolverProceso(catalogo, entity, processType) {
  const entidad = catalogo.get(entity);
  if (!entidad) throw boom.badRequest(`entity debe ser uno de: ${[...catalogo.keys()].join(', ')}.`);
  if (!PROCESS_TYPES.includes(processType)) throw boom.badRequest(`ProcessType debe ser uno de: ${PROCESS_TYPES.join(', ')}.`);
  const manejador = entidad.get(processType);
  if (!manejador) throw boom.methodNotAllowed(`La entidad '${entity}' no admite el proceso ${processType}. Admite: ${[...entidad.keys()].join(', ')}.`);
  return manejador;
}

export { lista };
