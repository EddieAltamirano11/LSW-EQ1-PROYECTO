import { test } from 'node:test';
import assert from 'node:assert/strict';
import { errorSinAsk, sesionRegularAbierta } from '../src/api/v2/services/horarioMercado.js';

const TWS = 'TWS 354: Requested market data is not subscribed. Delayed market data is available.; TWS 10167: Displaying delayed market data.';

test('la sesión regular es de lunes a viernes de 9:30 a 16:00 en Nueva York', () => {
  assert.equal(sesionRegularAbierta(Date.parse('2026-12-02T15:00:00Z')), true); // miércoles 10:00 ET
  assert.equal(sesionRegularAbierta(Date.parse('2026-12-02T14:29:00Z')), false); // 9:29 ET
  assert.equal(sesionRegularAbierta(Date.parse('2026-12-03T03:26:48Z')), false); // 22:26 ET
  assert.equal(sesionRegularAbierta(Date.parse('2026-12-05T16:00:00Z')), false); // sábado
});

test('sin ask: explica mercado cerrado o datos diferidos y deja el texto de TWS en detail', () => {
  const cerrado = errorSinAsk('IBKR', 'GOOGL', { quoteDiagnostic: TWS }, { ahora: Date.parse('2026-12-03T03:26:48Z'), sugerencia: 'Prográmalo.' });
  assert.equal(cerrado.output.statusCode, 503);
  assert.match(cerrado.message, /^Mercado cerrado: IBKR no entrega bid\/ask de GOOGL fuera del horario regular/);
  assert.match(cerrado.message, /Prográmalo\.$/);
  assert.doesNotMatch(cerrado.message, /TWS 354/);
  assert.equal(cerrado.output.payload.reason, 'MARKET_CLOSED');
  assert.equal(cerrado.output.payload.detail, TWS);

  const diferido = errorSinAsk('IBKR', 'GOOGL', { quoteDiagnostic: TWS }, { ahora: Date.parse('2026-12-02T15:00:00Z') });
  assert.equal(diferido.output.payload.reason, 'DELAYED_DATA_WITHOUT_ASK');
  assert.match(diferido.message, /solo entrega datos diferidos/);

  const generico = errorSinAsk('ALPACA', 'AAPL', { ask: null }, { ahora: Date.parse('2026-12-02T15:00:00Z') });
  assert.equal(generico.output.payload.reason, 'ASK_NOT_REPORTED');
  assert.equal(generico.output.payload.detail, undefined);
});
