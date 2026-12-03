import { test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import {
  procesar,
  programar,
  cancelar,
  validarLimites,
  validarSolicitud,
} from '../src/api/v1/services/collaresProgramados.js';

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
