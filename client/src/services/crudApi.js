// Cliente del microservicio CRUD único (/api/v2/crud) y del screener de 3 modos.
// Toda operación viaja con entity + ProcessType + DBServer como parámetros; los datos van en el cuerpo.

export const LECTURAS = new Set(['GetAll', 'GetOne']);
const DB_SERVER = { mongodb: 'MongoDB', supabase: 'Supabase' };

export class ErrorDeProceso extends Error {
  constructor(mensaje, { status, bitacora } = {}) {
    super(mensaje);
    this.name = 'ErrorDeProceso';
    this.status = status;
    this.bitacora = bitacora;
  }
}

export function urlDeProceso(apiBase, { entity, processType, dbTarget, params = {} }) {
  const query = new URLSearchParams({ entity, ProcessType: processType, DBServer: DB_SERVER[dbTarget] ?? 'MongoDB' });
  for (const [clave, valor] of Object.entries(params)) {
    if (valor !== undefined && valor !== null && valor !== '') query.set(clave, valor);
  }
  return `${apiBase.replace(/\/$/, '')}/api/v2/crud?${query}`;
}

// Devuelve la bitácora completa; los registros resultantes están en bitacora.data[0].dataRes.
export async function ejecutarProceso({ apiBase, token, entity, processType, dbTarget, params, body, signal, fetcher = fetch }) {
  const lectura = LECTURAS.has(processType);
  let respuesta;
  try {
    respuesta = await fetcher(urlDeProceso(apiBase, { entity, processType, dbTarget, params }), {
      method: lectura ? 'GET' : 'POST',
      signal,
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
      ...(!lectura && body !== undefined && { body: JSON.stringify(body) }),
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ErrorDeProceso('No hay conexión con la API. Revisa el servidor seleccionado.', { status: 0 });
  }
  let bitacora = null;
  try { bitacora = await respuesta.json(); } catch { /* respuesta sin JSON */ }
  if (!respuesta.ok || bitacora?.success === false) {
    throw new ErrorDeProceso(bitacora?.messageUSR ?? bitacora?.message ?? `La API respondió ${respuesta.status}.`,
      { status: respuesta.status, bitacora });
  }
  return bitacora;
}

export const registrosDe = bitacora => bitacora?.data?.find(paso => paso.principal)?.dataRes ?? [];

export async function ejecutarScreener({ apiBase, token, criterios, signal, fetcher = fetch }) {
  const respuesta = await fetcher(`${apiBase.replace(/\/$/, '')}/api/v2/strategy-screener/run`, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(criterios),
  });
  const data = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) throw new ErrorDeProceso(data.message ?? `El screener respondió ${respuesta.status}.`, { status: respuesta.status });
  return data;
}
