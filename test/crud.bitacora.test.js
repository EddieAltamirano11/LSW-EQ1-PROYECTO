import { strict as assert } from 'node:assert';
import test from 'node:test';
import { once } from 'node:events';
import express from 'express';
import jwt from 'jsonwebtoken';
import boom from '@hapi/boom';
import config from '../src/config/config.js';
import { authMiddleware } from '../src/middlewares/auth.middleware.js';
import { databaseContextMiddleware } from '../src/middlewares/databaseContext.middleware.js';
import { BITACORA, DATA, AddMSG, OK, FAIL } from '../src/api/v2/bitacora/bitacora.js';
import { crudRoutes } from '../src/api/v2/routes/crud.routes.js';
import { createCatalogo } from '../src/api/v2/services/crud.service.js';

// Servicios en memoria con la misma firma que los de v1: prueban el ruteo por ProcessType sin abrir bases.
function serviciosEnMemoria() {
  const filas = new Map([['UND-AAPL', { id: 'UND-AAPL', symbol: 'AAPL', companyName: 'Apple Inc.', spotPrice: 230 }]]);
  const underlying = {
    listUnderlyings: async () => [...filas.values()],
    getUnderlyingById: async id => filas.get(id) ?? Promise.reject(boom.notFound(`No existe ${id}`)),
    getUnderlyingBySymbol: async symbol => [...filas.values()].find(fila => fila.symbol === symbol),
    createUnderlying: async data => { const fila = { id: `UND-${data.symbol}`, ...data }; filas.set(fila.id, fila); return fila; },
    createUnderlyingsBatch: async items => items.map(item => ({ id: `UND-${item.symbol}`, ...item })),
    updateUnderlying: async (id, data) => { const fila = { ...filas.get(id), ...data }; filas.set(id, fila); return fila; },
    deleteUnderlying: async id => { const fila = filas.get(id); filas.delete(id); return fila; },
  };
  const eliminadas = [];
  const hedging = {
    listStrategies: async filter => [{ id: 'STRAT-1', status: filter.status ?? 'ACTIVE' }],
    updateStrategy: async (id, cambios) => ({ id, ...cambios }),
    deleteStrategy: async id => { eliminadas.push(id); return { id, status: 'CLOSED' }; },
  };
  return { underlying, hedging, eliminadas };
}

async function servidor(t, servicios) {
  const guardadas = [];
  const store = { guardar: async bitacora => { guardadas.push(bitacora); return { persisted: true }; } };
  const app = express();
  app.use(express.json(), authMiddleware, databaseContextMiddleware);
  app.use('/api/v2/crud', crudRoutes({ catalogo: createCatalogo({ ...servicios, bitacora: { consultar: async () => guardadas } }), store }));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const token = jwt.sign({ username: 'eddie', dbTarget: 'mongodb' }, config.JWT_SECRET, { expiresIn: '5m' });
  const llamar = (query, { method = 'POST', body, auth = token } = {}) => fetch(
    `http://127.0.0.1:${server.address().port}/api/v2/crud?${new URLSearchParams(query)}`,
    { method, headers: { 'Content-Type': 'application/json', ...(auth && { Authorization: `Bearer ${auth}` }) },
      ...(body !== undefined && { body: JSON.stringify(body) }) });
  return { llamar, guardadas };
}

test('la bitácora acumula pasos y se cierra con OK o FAIL', () => {
  const bitacora = BITACORA();
  const paso = DATA();
  paso.messageUSR = 'Listo';
  paso.dataRes = [{ id: 1 }, { id: 2 }];
  AddMSG(bitacora, paso, 'OK', 200, true);
  OK(bitacora);
  assert.equal(bitacora.success, true);
  assert.equal(bitacora.countData, 1);
  assert.equal(bitacora.countDataRes, 2);
  assert.equal(bitacora.data[0].secuencia, 1);
  assert.ok(bitacora.finishedAt);

  const fallida = BITACORA();
  AddMSG(fallida, { ...DATA(), messageDEV: 'detalle' }, 'FAIL', 404, true);
  FAIL(fallida);
  assert.equal(fallida.success, false);
  assert.equal(fallida.status, 404);
  assert.equal(fallida.messageDEV, 'detalle');
});

test('un solo endpoint resuelve el CRUD de subyacentes por ProcessType y registra cada proceso', async t => {
  const { llamar, guardadas } = await servidor(t, serviciosEnMemoria());
  let res = await llamar({ entity: 'subyacentes', ProcessType: 'GetAll' }, { method: 'GET' });
  let json = await res.json();
  assert.equal(res.status, 200);
  assert.equal(json.countDataRes, 1);
  assert.equal(json.loggedUser, 'eddie');
  assert.equal(json.dbServer, 'mongodb');

  res = await llamar({ entity: 'subyacentes', ProcessType: 'AddOne', DBServer: 'Supabase' },
    { body: { symbol: 'msft', companyName: 'Microsoft', spotPrice: 420 } });
  json = await res.json();
  assert.equal(res.status, 201);
  assert.equal(json.dbServer, 'supabase');
  assert.equal(json.data[0].dataRes[0].symbol, 'MSFT');

  res = await llamar({ entity: 'subyacentes', ProcessType: 'UpdateOne', id: 'UND-MSFT' }, { body: { spotPrice: 425 } });
  assert.equal((await res.json()).data[0].dataRes[0].spotPrice, 425);
  res = await llamar({ entity: 'subyacentes', ProcessType: 'DeleteOne', id: 'UND-MSFT' });
  assert.equal(res.status, 200);
  assert.equal(guardadas.length, 4);
  assert.deepEqual(guardadas.map(b => b.processType), ['GetAll', 'AddOne', 'UpdateOne', 'DeleteOne']);
});

test('los errores de validación y de proceso quedan en la bitácora con su mensaje para el usuario', async t => {
  const { llamar, guardadas } = await servidor(t, serviciosEnMemoria());
  assert.equal((await llamar({ entity: 'subyacentes', ProcessType: 'GetAll' }, { auth: '' })).status, 401);
  assert.equal((await llamar({ entity: 'clientes', ProcessType: 'GetAll' })).status, 400);
  assert.equal((await llamar({ entity: 'subyacentes', ProcessType: 'Borrar' })).status, 400);
  assert.equal((await llamar({ entity: 'subyacentes', ProcessType: 'DeleteMany' })).status, 405);
  assert.equal((await llamar({ entity: 'subyacentes', ProcessType: 'AddOne' }, { method: 'GET' })).status, 405);
  const faltante = await llamar({ entity: 'subyacentes', ProcessType: 'AddOne' }, { body: { symbol: 'X' } });
  const json = await faltante.json();
  assert.equal(faltante.status, 400);
  assert.match(json.messageUSR, /obligatorios/);
  assert.equal(json.success, false);
  const noExiste = await llamar({ entity: 'subyacentes', ProcessType: 'GetOne', id: 'NADA' }, { method: 'GET' });
  assert.equal(noExiste.status, 404);
  assert.ok(guardadas.every(b => b.success === false));
});

test('coberturas valida los cambios permitidos y elimina varias en un solo proceso', async t => {
  const servicios = serviciosEnMemoria();
  const { llamar } = await servidor(t, servicios);
  assert.equal((await llamar({ entity: 'coberturas', ProcessType: 'UpdateOne', id: 'STRAT-1' }, { body: { status: 'VENDIDA' } })).status, 400);
  const res = await llamar({ entity: 'coberturas', ProcessType: 'UpdateOne', id: 'STRAT-1' }, { body: { status: 'CLOSED', sharesCount: 200 } });
  assert.deepEqual((await res.json()).data[0].dataRes[0], { id: 'STRAT-1', status: 'CLOSED', 'underlying.sharesCount': 200 });
  const enSupabase = await llamar({ entity: 'coberturas', ProcessType: 'UpdateOne', id: 'STRAT-1', DBServer: 'Supabase' }, { body: { sharesCount: 300 } });
  assert.deepEqual((await enSupabase.json()).data[0].dataRes[0], { id: 'STRAT-1', underlying: { sharesCount: 300 } });
  const lote = await llamar({ entity: 'coberturas', ProcessType: 'DeleteMany' }, { body: { ids: ['STRAT-1', 'STRAT-2'] } });
  assert.equal((await lote.json()).countDataRes, 2);
  assert.deepEqual(servicios.eliminadas, ['STRAT-1', 'STRAT-2']);
});

test('la consulta de la bitácora no se registra a sí misma', async t => {
  const { llamar, guardadas } = await servidor(t, serviciosEnMemoria());
  await llamar({ entity: 'subyacentes', ProcessType: 'GetAll' }, { method: 'GET' });
  const res = await llamar({ entity: 'bitacora', ProcessType: 'GetAll' }, { method: 'GET' });
  const json = await res.json();
  assert.equal(res.status, 200);
  assert.equal(json.countDataRes, 1);
  assert.equal(json.bitacoraPersisted, false);
  assert.equal(guardadas.length, 1);
});
