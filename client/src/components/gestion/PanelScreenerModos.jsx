import { useReducer, useRef } from 'react';
import { Loader2, Play } from 'lucide-react';
import { useGestion } from '../../gestion/GestionContext';
import { ejecutarScreener } from '../../services/crudApi';
import { LABELS } from '../coresResultados';

const MODOS = [
  { id: 'FREE', titulo: 'Libre', ayuda: 'Mejores empresas para cada estrategia del catálogo.' },
  { id: 'BY_STRATEGY', titulo: 'Por estrategia', ayuda: 'Eliges la estrategia; el sistema ordena las empresas.' },
  { id: 'BY_TICKER', titulo: 'Por empresa', ayuda: 'Eliges la empresa; el sistema ordena las estrategias.' },
];
const ESTRATEGIAS = [['COLLAR_SPREAD', 'Collar Spread'], ['PROTECTIVE_PUT', 'Protective Put']];
const CORES = ['001', '002', '003', '005', '006'];
const NIVEL = { ALTA: 'bg-[var(--ui-soft)] text-[var(--ui-green)] border-[var(--ui-green)]', MEDIA: 'bg-amber-50 text-amber-800 border-amber-300', BAJA: 'bg-red-50 text-red-800 border-red-300' };

const inicial = { modo: 'FREE', estrategia: 'COLLAR_SPREAD', ticker: '', cores: ['002', '001'], horizonte: 45, cargando: false, respuesta: null, error: null };

function reducer(estado, accion) {
  switch (accion.type) {
    case 'campo': return { ...estado, [accion.campo]: accion.valor };
    case 'core': return { ...estado, cores: estado.cores.includes(accion.id) ? estado.cores.filter(id => id !== accion.id) : [...estado.cores, accion.id] };
    case 'inicio': return { ...estado, cargando: true, error: null };
    case 'exito': return { ...estado, cargando: false, respuesta: accion.respuesta };
    case 'fallo': return { ...estado, cargando: false, error: accion.error };
    default: return estado;
  }
}

// Convierte la respuesta de cualquiera de los 3 modos a filas (ticker, estrategia, score, nivel, métricas).
export function filasDeRespuesta(respuesta) {
  if (!respuesta) return [];
  if (respuesta.results) return respuesta.results;
  return (respuesta.candidates ?? []).map(candidato => {
    const [id, item] = Object.entries(candidato.strategies ?? {})[0] ?? [];
    return item ? { ticker: candidato.symbol, strategy: id, score: item.score, nivel: item.nivel, confluence: candidato.score,
      metrics: item.metrics } : null;
  }).filter(Boolean);
}

const usd = valor => (valor === null || valor === undefined ? 'Sin techo' : `$${Number(valor).toFixed(2)}`);

export default function PanelScreenerModos() {
  const { apiBase, token, notificar } = useGestion();
  const [estado, dispatch] = useReducer(reducer, inicial);
  const cancelacion = useRef(null);
  const filas = filasDeRespuesta(estado.respuesta);
  const fijar = (campo, valor) => dispatch({ type: 'campo', campo, valor });

  const ejecutar = async evento => {
    evento.preventDefault();
    if (!estado.cores.length) { notificar('error', 'Selecciona al menos un core', 'El screener necesita cores para la confluencia.'); return; }
    if (estado.modo === 'BY_TICKER' && !estado.ticker.trim()) { notificar('error', 'Falta la empresa', 'Escribe un ticker, por ejemplo MSFT.'); return; }
    cancelacion.current?.abort();
    cancelacion.current = new AbortController();
    const criterios = { mode: estado.modo, activeCores: estado.cores, dteHorizon: estado.horizonte, limit: 5,
      ...(estado.modo === 'BY_STRATEGY' && { strategy: estado.estrategia }),
      ...(estado.modo === 'BY_TICKER' && { ticker: estado.ticker.trim().toUpperCase() }) };
    dispatch({ type: 'inicio' });
    try {
      const respuesta = await ejecutarScreener({ apiBase, token, criterios, signal: cancelacion.current.signal });
      dispatch({ type: 'exito', respuesta });
      notificar('exito', 'Screener ejecutado', `${filasDeRespuesta(respuesta).length} recomendación(es) · estado ${respuesta.status}.`);
    } catch (error) {
      if (error.name === 'AbortError') return;
      dispatch({ type: 'fallo', error: error.message });
      notificar('error', 'El screener no respondió', error.message);
    }
  };

  return (
    <section aria-labelledby="titulo-screener" className="ui-panel p-4">
      <h2 id="titulo-screener" className="text-base font-semibold">Selección estrategia ↔ empresa</h2>
      <p className="text-xs text-[var(--ui-muted)]">Una sola pantalla con 3 modos de entrada sobre el mismo motor de confluencia. Solo recomienda: no ejecuta órdenes.</p>
      <form onSubmit={ejecutar} className="mt-3 grid gap-3 lg:grid-cols-[1fr_1fr]">
        <div>
          <div className="ui-segments grid-cols-3" role="radiogroup" aria-label="Modo de selección">
            {MODOS.map(modo => (
              <button key={modo.id} type="button" role="radio" aria-checked={estado.modo === modo.id} aria-pressed={estado.modo === modo.id}
                className="ui-option" onClick={() => fijar('modo', modo.id)}>{modo.titulo}</button>
            ))}
          </div>
          <p className="mt-1 text-xs text-[var(--ui-muted)]">{MODOS.find(m => m.id === estado.modo).ayuda}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {estado.modo === 'BY_STRATEGY' && (
              <label className="text-xs font-semibold">Estrategia
                <select className="ui-field mt-1 block h-9 px-2 text-sm" value={estado.estrategia} onChange={e => fijar('estrategia', e.target.value)}>
                  {ESTRATEGIAS.map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
                </select>
              </label>
            )}
            {estado.modo === 'BY_TICKER' && (
              <label className="text-xs font-semibold">Empresa (ticker)
                <input className="ui-field mt-1 block h-9 w-32 px-2 text-sm uppercase" value={estado.ticker} maxLength={8} onChange={e => fijar('ticker', e.target.value)} placeholder="MSFT" />
              </label>
            )}
            <label className="text-xs font-semibold">Vencimiento
              <select className="ui-field mt-1 block h-9 px-2 text-sm" value={estado.horizonte} onChange={e => fijar('horizonte', Number(e.target.value))}>
                {[30, 45, 60].map(dias => <option key={dias} value={dias}>{dias} días</option>)}
              </select>
            </label>
          </div>
        </div>
        <fieldset>
          <legend className="ui-label text-xs font-semibold">Cores de confluencia</legend>
          <div className="mt-1 flex flex-wrap gap-2">
            {CORES.map(id => (
              <label key={id} className="ui-chip cursor-pointer text-xs">
                <input type="checkbox" checked={estado.cores.includes(id)} onChange={() => dispatch({ type: 'core', id })} />
                {id} · {LABELS[id]}
              </label>
            ))}
          </div>
          <button type="submit" disabled={estado.cargando} className="ui-button ui-button--primary mt-3 gap-2">
            {estado.cargando ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
            {estado.cargando ? 'Consultando fuentes reales…' : 'Ejecutar screener'}
          </button>
        </fieldset>
      </form>

      <div className="mt-4 overflow-x-auto">
        <table className="ranking-table w-full text-left text-sm tabular-nums">
          <thead className="text-xs uppercase text-[var(--ui-muted)]">
            <tr><th>#</th><th>Empresa</th><th>Estrategia</th><th className="text-right">Score</th><th>Nivel</th><th className="text-right">Confluencia</th>
              <th className="text-right">Pérdida máx.</th><th className="text-right">Ganancia máx.</th><th className="text-right">Breakeven</th></tr>
          </thead>
          <tbody>
            {!filas.length && (
              <tr><td colSpan={9} className="py-6 text-center text-[var(--ui-muted)]">
                {estado.error ?? (estado.respuesta ? 'Ninguna empresa pasó los filtros. Revisa las excluidas abajo.' : 'Elige un modo y ejecuta el screener.')}
              </td></tr>
            )}
            {filas.map((fila, indice) => (
              <tr key={`${fila.ticker}-${fila.strategy}`} className="border-t border-[var(--ui-border)]">
                <td>{indice + 1}</td>
                <td className="font-semibold">{fila.ticker}</td>
                <td>{ESTRATEGIAS.find(([id]) => id === fila.strategy)?.[1] ?? fila.strategy}</td>
                <td className="text-right font-semibold">{fila.score}</td>
                <td><span className={`rounded border px-2 py-0.5 text-xs font-semibold ${NIVEL[fila.nivel] ?? ''}`}>{fila.nivel}</span></td>
                <td className="text-right">{fila.confluence}</td>
                <td className="text-right">{usd(fila.metrics?.maxLoss)}</td>
                <td className="text-right">{usd(fila.metrics?.maxProfit)}</td>
                <td className="text-right">{usd(fila.metrics?.breakEven)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {estado.respuesta?.excluded?.length > 0 && (
        <details className="mt-3 text-xs">
          <summary className="cursor-pointer font-semibold">Empresas excluidas ({estado.respuesta.excluded.length})</summary>
          <ul className="mt-2 grid gap-1 sm:grid-cols-2">
            {estado.respuesta.excluded.map(item => <li key={item.symbol}><strong>{item.symbol}</strong> · {item.exclusionType}: {item.reason}</li>)}
          </ul>
        </details>
      )}
    </section>
  );
}
