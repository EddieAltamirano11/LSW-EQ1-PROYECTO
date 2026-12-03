import { strict as assert } from 'node:assert';
import test from 'node:test';
import { createStrategyScreener, parseScreenerInput } from '../src/api/v2/services/strategyScreener.service.js';
import { observation } from '../src/api/v2/services/strategyScreener/observations.js';
import { protectivePutCore, puntuarEstrategia, STRATEGY_CATALOG } from '../src/api/v2/services/strategyScreener/strategyCatalog.js';

// Fuentes controladas con forma conocida para verificar los 3 modos sin llamar a proveedores reales.
const asOf = Date.parse('2026-11-12T22:00:00Z');
const observed = observation('Fuente controlada', '2026-11-12T21:00:00Z', 'Observación de prueba');
const stock = { price: 100, evidence: observed };
const earnings = { start: '2027-01-20', end: '2027-01-21', estimated: true, evidence: observed };

function financial(scenario = 'VIABLE') {
  const prior = { end: '2025-09-30', assets: 1000, currentAssets: 600, currentLiabilities: 200, liabilities: 500,
    equity: 500, retained: 260, cash: 280, longDebt: 200, currentDebt: 50, shortDebt: 0,
    revenue: 1800, gross: 600, operating: 330, net: 300, cashFlow: 340, interest: null, eps: 10, shares: 100 };
  const current = { ...prior, end: '2026-09-30', revenue: 2000, gross: 750, operating: 400, net: 360, cashFlow: 440 };
  if (scenario === 'MARGINAL') current.cashFlow = -100;
  return { years: [current, prior], cik: '0012345678', sic: 3571, evidence: [observed], references: [] };
}

function chain({ conCall = true } = {}) {
  const base = { underlying: 'TEST', expiration: '2026-12-24', bid: 2, ask: 2.2,
    multiplier: 100, standard: true, volume: 100, interest: 80, gamma: 0.04, delay: 15, at: asOf - 3600000 };
  const contracts = [{ ...base, symbol: 'TEST261224P00095000', type: 'put', strike: 95 }];
  if (conCall) contracts.push({ ...base, symbol: 'TEST261224C00105000', type: 'call', strike: 105 });
  return { target: Date.parse(base.expiration), evidence: [observed], contracts };
}

function screener(universe, { premium = {}, sinCall = new Set(), marginal = new Set() } = {}) {
  return createStrategyScreener({ universe, now: () => asOf,
    edgar: { issuerIndex: async () => new Map(), statements: async symbol => financial(marginal.has(symbol) ? 'MARGINAL' : 'VIABLE') },
    marketData: { obtenerSesionBursatil: async () => ({}), obtenerPrecioSubyacente: async () => stock,
      obtenerFechaResultados: async () => earnings, obtenerCadenaOpciones: async symbol => {
        const data = chain({ conCall: !sinCall.has(symbol) });
        if (premium[symbol]) Object.assign(data.contracts[0], { bid: premium[symbol] - 0.05, ask: premium[symbol] });
        return data;
      } },
  });
}

test('valida los 3 modos y sus parámetros obligatorios', () => {
  const base = { activeCores: ['002'] };
  assert.throws(() => parseScreenerInput({ ...base, mode: 'OTRO' }), /mode debe ser uno de/);
  assert.throws(() => parseScreenerInput({ ...base, mode: 'BY_STRATEGY', strategy: 'IRON_CONDOR' }), /BY_STRATEGY requiere strategy/);
  assert.throws(() => parseScreenerInput({ ...base, mode: 'BY_TICKER' }), /BY_TICKER requiere ticker/);
  assert.deepEqual(parseScreenerInput({ ...base, mode: 'FREE' }).strategies, [...STRATEGY_CATALOG.keys()]);
  assert.deepEqual(parseScreenerInput({ ...base, mode: 'BY_STRATEGY', strategy: 'PROTECTIVE_PUT' }).strategies, ['PROTECTIVE_PUT']);
  const porTicker = parseScreenerInput({ ...base, mode: 'BY_TICKER', ticker: ' msft ' });
  assert.equal(porTicker.ticker, 'MSFT');
  assert.equal(porTicker.strategy, null);
});

test('el Protective Put elige el put líquido más cercano al 95 % y no declara techo de ganancia', () => {
  const core = protectivePutCore(stock, chain());
  assert.equal(core.result.eligible, true);
  assert.equal(core.result.put.strike, 95);
  assert.equal(core.result.call, null);
  assert.equal(core.result.maxProfit, null);
  assert.equal(core.result.breakEven, 102.2);
  assert.equal(core.result.maxLoss, 720);
  const sinPut = protectivePutCore(stock, { ...chain(), contracts: [] });
  assert.equal(sinPut.result.eligible, false);
});

test('el adaptador combina confluencia y métricas en un score acotado con nivel ALTA, MEDIA o BAJA', () => {
  const metrics = protectivePutCore(stock, chain()).result;
  const alto = puntuarEstrategia(100, metrics);
  const bajo = puntuarEstrategia(0, metrics);
  assert.ok(alto.score <= 100 && bajo.score >= 0 && alto.score > bajo.score);
  assert.equal(alto.nivel, 'ALTA');
  assert.equal(bajo.nivel, 'BAJA');
});

test('FREE devuelve un ranking por cada estrategia del catálogo y la lista común de resultados', async () => {
  const run = screener([{ symbol: 'AAA', companyName: 'AAA' }, { symbol: 'BBB', companyName: 'BBB' }], { sinCall: new Set(['BBB']) });
  const out = await run(parseScreenerInput({ mode: 'FREE', activeCores: ['002'] }));
  assert.equal(out.mode, 'FREE');
  assert.deepEqual(Object.keys(out.rankings), ['COLLAR_SPREAD', 'PROTECTIVE_PUT']);
  assert.deepEqual(out.rankings.COLLAR_SPREAD.map(item => item.ticker), ['AAA']);
  assert.deepEqual(out.rankings.PROTECTIVE_PUT.map(item => item.ticker).sort(), ['AAA', 'BBB']);
  for (const item of out.results) {
    assert.ok(['ALTA', 'MEDIA', 'BAJA'].includes(item.nivel));
    assert.ok(Number.isFinite(item.metrics.breakEven) && Number.isFinite(item.metrics.maxLoss));
    assert.ok(item.evidence.length > 0);
  }
});

test('BY_TICKER evalúa todas las estrategias para una sola empresa y respeta el veto de viabilidad', async () => {
  const run = screener([{ symbol: 'AAA', companyName: 'AAA' }], { marginal: new Set(['VET']) });
  const out = await run(parseScreenerInput({ mode: 'BY_TICKER', ticker: 'AAA', activeCores: ['002'] }));
  assert.deepEqual(new Set(out.results.map(item => item.ticker)), new Set(['AAA']));
  assert.deepEqual(out.results.map(item => item.strategy).sort(), ['COLLAR_SPREAD', 'PROTECTIVE_PUT']);
  const vetada = await run(parseScreenerInput({ mode: 'BY_TICKER', ticker: 'VET', activeCores: ['002'] }));
  assert.equal(vetada.results.length, 0);
  assert.equal(vetada.excluded[0].exclusionType, 'VIABILITY_VETO');
});

test('BY_STRATEGY conserva el contrato vigente del Collar (candidates sin results)', async () => {
  const run = screener([{ symbol: 'AAA', companyName: 'AAA' }]);
  const out = await run(parseScreenerInput({ mode: 'BY_STRATEGY', strategy: 'COLLAR_SPREAD', activeCores: ['002'] }));
  assert.equal('results' in out, false);
  assert.equal(out.candidates[0].symbol, 'AAA');
  assert.equal(out.candidates[0].cores['004'].result.eligible, true);
});

test('Por estrategia conserva el top de Libre antes de aplicar el límite', async () => {
  const run = screener(['AAA', 'BBB'].map(symbol => ({ symbol, companyName: symbol })), { premium: { AAA: 4, BBB: 1 } });
  const common = { activeCores: ['002'], limit: 1 };
  const free = await run(parseScreenerInput({ ...common, mode: 'FREE' }));
  const fixed = await run(parseScreenerInput({ ...common, mode: 'BY_STRATEGY', strategy: 'PROTECTIVE_PUT' }));
  assert.deepEqual(free.results.filter(row => row.strategy === 'PROTECTIVE_PUT').map(row => row.ticker), ['BBB']);
  assert.equal(free.rankings.PROTECTIVE_PUT[0].ticker, 'BBB');
  assert.equal(fixed.candidates[0].symbol, free.rankings.PROTECTIVE_PUT[0].ticker);
});
