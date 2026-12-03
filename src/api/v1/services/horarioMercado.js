import boom from '@hapi/boom';

// Sesión regular de NYSE/NASDAQ: lunes a viernes de 9:30 a 16:00 en Nueva York.
// No contempla feriados; en un feriado el mensaje cae en los casos genéricos, sin afirmar que el mercado está abierto.
export function sesionRegularAbierta(ahora = Date.now()) {
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date(ahora))
      .map(({ type, value }) => [type, value]),
  );
  if (['Sat', 'Sun'].includes(partes.weekday)) return false;
  const minutos = Number(partes.hour) * 60 + Number(partes.minute);
  return minutos >= 9 * 60 + 30 && minutos < 16 * 60;
}

// Códigos de TWS que indican que la cuenta no tiene datos en tiempo real y recibe datos diferidos.
const SIN_SUSCRIPCION = /\bTWS (354|10167|10168|2186)\b/;

/**
 * Error 503 cuando el broker no informó el ask: explica la causa en lenguaje claro y deja el texto técnico en `detail`.
 * `sugerencia` se añade al final (por ejemplo, la opción de programar para la próxima sesión).
 */
export function errorSinAsk(broker, ticker, cotizacion, { ahora = Date.now(), sugerencia = '' } = {}) {
  const diagnostico = cotizacion?.quoteDiagnostic ?? null;
  let motivo;
  let reason;
  if (!sesionRegularAbierta(ahora)) {
    reason = 'MARKET_CLOSED';
    motivo = `Mercado cerrado: ${broker} no entrega bid/ask de ${ticker} fuera del horario regular (lunes a viernes, 9:30–16:00 ET).`;
  } else if (diagnostico && SIN_SUSCRIPCION.test(diagnostico)) {
    reason = 'DELAYED_DATA_WITHOUT_ASK';
    motivo = `${broker} solo entrega datos diferidos para esta cuenta (no tiene suscripción de datos en tiempo real) y no informó el ask de ${ticker}.`;
  } else {
    reason = 'ASK_NOT_REPORTED';
    motivo = `${broker} no informó el ask de ${ticker}.`;
  }
  const error = boom.serverUnavailable(`${motivo} No se envió ninguna orden: sin una cotización observada no se fija ni se estima el precio.${sugerencia ? ` ${sugerencia}` : ''}`);
  Object.assign(error.output.payload, { reason, ...(diagnostico ? { detail: diagnostico } : {}) });
  return error;
}
