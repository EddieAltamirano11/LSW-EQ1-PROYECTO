import { Fragment, useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, RefreshCw } from 'lucide-react';
import { useGestion } from '../../gestion/GestionContext';
import EstadoTabla from './EstadoTabla';

const FILTROS = [['', 'Todas'], ['subyacentes', 'Subyacentes'], ['coberturas', 'Coberturas'], ['patas', 'Patas']];

// Bitácora de procesos: cada fila es una ejecución del microservicio CRUD con su resultado y mensajes.
export default function TablaBitacora() {
  const { estado, cargar } = useGestion();
  const { registros, cargando, error } = estado.colecciones.bitacora;
  const [entidad, setEntidad] = useState('');
  const [abierta, setAbierta] = useState(null);

  useEffect(() => { cargar('bitacora', { filterEntity: entidad, limit: 100 }); }, [cargar, entidad, estado.dbTarget]);

  return (
    <section aria-labelledby="titulo-bitacora" className="ui-panel p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="titulo-bitacora" className="mr-auto text-base font-semibold">Bitácora de procesos</h2>
        <label className="flex items-center gap-2 text-xs font-semibold">
          Entidad
          <select className="ui-field h-9 px-2 text-sm" value={entidad} onChange={e => setEntidad(e.target.value)}>
            {FILTROS.map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
          </select>
        </label>
        <button type="button" className="ui-button ui-button--inverse gap-2" onClick={() => cargar('bitacora', { filterEntity: entidad, limit: 100 })} disabled={cargando}>
          <RefreshCw className={`h-4 w-4 ${cargando ? 'animate-spin' : ''}`} aria-hidden="true" />Actualizar
        </button>
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="ranking-table w-full text-left text-sm tabular-nums">
          <thead className="text-xs uppercase text-[var(--ui-muted)]">
            <tr><th><span className="sr-only">Detalle</span></th><th>Fecha</th><th>Proceso</th><th>Usuario</th><th>Base</th><th>Resultado</th><th className="text-right">Registros</th><th className="text-right">ms</th></tr>
          </thead>
          <tbody>
            <EstadoTabla columnas={8} cargando={cargando} error={error} vacio={!registros.length} textoVacio="Aún no hay procesos registrados en esta base." />
            {!error && registros.map((entrada, indice) => {
              const id = entrada.id ?? `${entrada.startedAt}-${indice}`;
              const expandida = abierta === id;
              return (
                <Fragment key={id}>
                  <tr className="border-t border-[var(--ui-border)]">
                    <td>
                      <button type="button" className="ui-button ui-icon-button" aria-expanded={expandida} aria-label="Ver mensajes"
                        onClick={() => setAbierta(expandida ? null : id)}>
                        {expandida ? <ChevronDown className="h-4 w-4" aria-hidden="true" /> : <ChevronRight className="h-4 w-4" aria-hidden="true" />}
                      </button>
                    </td>
                    <td className="whitespace-nowrap">{new Date(entrada.startedAt).toLocaleString('es-MX')}</td>
                    <td className="font-semibold">{entrada.process}</td>
                    <td>{entrada.loggedUser}</td>
                    <td>{entrada.dbServer}</td>
                    <td>
                      <span className={`ui-chip min-h-0 px-2 py-0.5 text-xs ${entrada.success ? '' : 'border-red-300 bg-red-50 text-red-800'}`}>
                        {entrada.success ? 'OK' : 'FAIL'} {entrada.status}
                      </span>
                    </td>
                    <td className="text-right">{entrada.countDataRes}</td>
                    <td className="text-right">{entrada.durationMs}</td>
                  </tr>
                  {expandida && (
                    <tr className="bg-[var(--ui-soft)]">
                      <td colSpan={8} className="text-xs leading-relaxed">
                        <p><strong>Usuario:</strong> {entrada.messageUSR || '—'}</p>
                        <p><strong>Desarrollador:</strong> {entrada.messageDEV || '—'}</p>
                        {entrada.data?.map(paso => (
                          <p key={paso.secuencia} className="font-mono">#{paso.secuencia} {paso.method} {paso.api}</p>
                        ))}
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
