import { available, iso, observation, time, unavailable } from './observations.js';
import { clamp, round } from './historialTecnico.js';
import { contratoLiquido, spreadRelativo as spread } from '../../../v1/services/cadenaOpciones.service.js';
import { strategyCore } from './optionsCores.js';

// Catálogo de estrategias del screener de 3 modos (FREE, BY_STRATEGY, BY_TICKER).
// Cada estrategia tiene un adaptador que recibe el precio y la cadena real y devuelve sus métricas
// (pérdida máxima, ganancia máxima y breakeven) o la razón por la que no se puede armar.

function contractEvidence(option) {
  return observation('Webull OpenAPI · Option Snapshot', iso(option.at), option.symbol, option.delay);
}

// Protective Put: acciones largas + put OTM líquido más cercano al 95 % del precio y al horizonte pedido.
export function protectivePutCore(spot, chain) {
  if (!chain || !(spot?.price > 0)) return unavailable('Faltan precio del subyacente o cadena con cotizaciones verificables.');
  const baseEvidence = [spot.evidence, ...chain.evidence];
  const puts = chain.contracts.filter(option => contratoLiquido(option) && option.type === 'put' && option.strike < spot.price);
  puts.sort((a, b) => Math.abs(time(a.expiration) - chain.target) - Math.abs(time(b.expiration) - chain.target)
    || Math.abs(a.strike / spot.price - 0.95) - Math.abs(b.strike / spot.price - 0.95)
    || spread(a) - spread(b) || a.symbol.localeCompare(b.symbol));
  const put = puts[0];
  if (!put) return available({ eligible: false, reason: 'No hay un put OTM con liquidez y costo verificables.' }, baseEvidence);
  const basis = spot.price + put.ask;
  return available({ eligible: true, underlyingPrice: spot.price, expiration: put.expiration, shares: put.multiplier,
    put: { ...put, spreadPct: round(spread(put) * 100) }, call: null,
    netPremiumPerShare: round(put.ask), maxLoss: round((basis - put.strike) * put.multiplier),
    maxProfit: null, breakEven: round(basis), currency: 'USD',
    scenario: 'Acciones largas al precio de referencia y put al ask. La ganancia máxima no tiene techo. Métricas al vencimiento antes de comisiones.' },
  [...baseEvidence, contractEvidence(put)]);
}

export const STRATEGY_CATALOG = new Map([
  ['COLLAR_SPREAD', { label: 'Collar Spread', adapter: strategyCore }],
  ['PROTECTIVE_PUT', { label: 'Protective Put', adapter: protectivePutCore }],
]);

// Adaptador de confluencia a estrategia: 40 % protección, 30 % eficiencia de costo y 30 % riesgo,
// combinado 60/40 con la confluencia de los cores. Nivel ALTA (≥ 70), MEDIA (≥ 40) o BAJA.
export function puntuarEstrategia(confluenceScore, metrics) {
  const { underlyingPrice: spot, put, netPremiumPerShare: cost, maxLoss, shares } = metrics;
  const proteccion = clamp(put.strike / spot, 0, 1);
  const eficiencia = clamp(1 - Math.max(cost, 0) / (0.05 * spot), 0, 1);
  const riesgo = clamp(1 - maxLoss / (spot * shares * 0.15), 0, 1);
  const ajuste = 0.4 * proteccion + 0.3 * eficiencia + 0.3 * riesgo;
  const score = round(clamp(0.6 * confluenceScore + 40 * ajuste));
  const nivel = score >= 70 ? 'ALTA' : score >= 40 ? 'MEDIA' : 'BAJA';
  return { score, nivel, components: { proteccion: round(proteccion, 4), eficiencia: round(eficiencia, 4), riesgo: round(riesgo, 4) } };
}
