import { useEffect, useState } from 'react';
import { Layers, Pencil, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import { useGestion } from '../../gestion/GestionContext';
import { ACCIONES } from '../../gestion/gestionReducer';
import ModalFormulario from './ModalFormulario';
import ModalConfirmar from './ModalConfirmar';
import ModalPatas from './ModalPatas';
import EstadoTabla from './EstadoTabla';

export const ESTADOS = [['ACTIVE', 'Activa'], ['PARTIALLY_EXECUTED', 'Parcial'], ['CLOSED', 'Cerrada'], ['EXPIRED', 'Vencida']];
const ETIQUETA_ESTADO = Object.fromEntries(ESTADOS);
const ESTRATEGIAS = { PROTECTIVE_PUT: 'Protective Put', COLLAR: 'Collar', COLLAR_SPREAD: 'Collar Spread' };
const CAMPOS_EDICION = [
  { nombre: 'status', etiqueta: 'Estado', tipo: 'select', opciones: ESTADOS, requerido: true },
  { nombre: 'sharesCount', etiqueta: 'Acciones cubiertas', tipo: 'number', min: 1, paso: 1 },
  { nombre: 'portfolioId', etiqueta: 'Portafolio', tipo: 'text', ancho: 'completo' },
];

const usd = valor => (Number.isFinite(Number(valor)) ? `$${Number(valor).toFixed(2)}` : '—');
const fecha = valor => (valor ? new Date(valor).toLocaleDateString('es-MX') : '—');

export default function TablaCoberturas() {
  const { estado, dispatch, cargar, guardar, eliminar } = useGestion();
  const { registros, cargando, error } = estado.colecciones.coberturas;
  const [estatus, setEstatus] = useState('');
  const { modal, seleccion } = estado;
  const cerrar = () => dispatch({ type: ACCIONES.CERRAR_MODAL });

  useEffect(() => { cargar('coberturas', { status: estatus }); }, [cargar, estatus, estado.dbTarget]);

  return (
    <section aria-labelledby="titulo-coberturas" className="ui-panel p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="titulo-coberturas" className="mr-auto text-base font-semibold">Coberturas registradas</h2>
        <label className="flex items-center gap-2 text-xs font-semibold">
          Estado
          <select className="ui-field h-9 px-2 text-sm" value={estatus} onChange={e => setEstatus(e.target.value)}>
            <option value="">Todas</option>
            {ESTADOS.map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
          </select>
        </label>
        <button type="button" className="ui-button ui-button--inverse gap-2" onClick={() => cargar('coberturas', { status: estatus })} disabled={cargando}>
          <RefreshCw className={`h-4 w-4 ${cargando ? 'animate-spin' : ''}`} aria-hidden="true" />Actualizar
        </button>
        <button type="button" className="ui-button ui-button--warning gap-2" disabled={!seleccion.length}
          onClick={() => dispatch({ type: ACCIONES.ABRIR_MODAL, tipo: 'eliminar-coberturas' })}>
          <Trash2 className="h-4 w-4" aria-hidden="true" />Eliminar ({seleccion.length})
        </button>
      </div>
      <p className="mt-1 text-xs text-[var(--ui-muted)]">Las coberturas nuevas se ejecutan desde la terminal del Dashboard; aquí se consultan, ajustan y dan de baja.</p>

      <div className="mt-3 overflow-x-auto">
        <table className="ranking-table w-full text-left text-sm tabular-nums">
          <thead className="text-xs uppercase text-[var(--ui-muted)]">
            <tr>
              <th><span className="sr-only">Seleccionar</span></th><th>Ticker</th><th>Estrategia</th><th>Broker</th><th>Estado</th>
              <th className="text-right">Acciones</th><th className="text-right">Piso</th><th className="text-right">Breakeven</th><th>Alta</th><th className="text-right">Opciones</th>
            </tr>
          </thead>
          <tbody>
            <EstadoTabla columnas={10} cargando={cargando} error={error} vacio={!registros.length} textoVacio="No hay coberturas con ese estado en esta base." />
            {!error && registros.map(registro => (
              <tr key={registro.id} className="border-t border-[var(--ui-border)]">
                <td>
                  <input type="checkbox" aria-label={`Seleccionar ${registro.id}`} checked={seleccion.includes(registro.id)}
                    onChange={() => dispatch({ type: ACCIONES.ALTERNAR_SELECCION, id: registro.id })} />
                </td>
                <td className="font-semibold">{registro.underlying?.symbol ?? '—'}</td>
                <td>{ESTRATEGIAS[registro.strategyType] ?? registro.strategyType}</td>
                <td>{registro.broker}</td>
                <td><span className="ui-chip min-h-0 px-2 py-0.5 text-xs">{ETIQUETA_ESTADO[registro.status] ?? registro.status}</span></td>
                <td className="text-right">{registro.underlying?.sharesCount ?? '—'}</td>
                <td className="text-right">{usd(registro.financialMetrics?.floorProtectionPrice)}</td>
                <td className="text-right">{usd(registro.financialMetrics?.breakevenPrice)}</td>
                <td>{fecha(registro.createdAt)}</td>
                <td className="whitespace-nowrap text-right">
                  <button type="button" className="ui-button ui-icon-button" aria-label={`Patas de ${registro.id}`} title="Patas (subdocumentos)"
                    onClick={() => dispatch({ type: ACCIONES.ABRIR_MODAL, tipo: 'patas', registro })}>
                    <Layers className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button type="button" className="ui-button ui-icon-button ml-1" aria-label={`Editar ${registro.id}`}
                    onClick={() => dispatch({ type: ACCIONES.ABRIR_MODAL, tipo: 'cobertura', registro })}>
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button type="button" className="ui-button ui-icon-button ml-1" aria-label={`Eliminar ${registro.id}`}
                    onClick={() => dispatch({ type: ACCIONES.ABRIR_MODAL, tipo: 'eliminar-cobertura', registro })}>
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modal?.tipo === 'cobertura' && (
        <ModalFormulario
          icono={ShieldCheck}
          titulo={`Editar ${modal.registro.underlying?.symbol ?? ''} · ${ESTRATEGIAS[modal.registro.strategyType] ?? ''}`}
          descripcion={modal.registro.id}
          campos={CAMPOS_EDICION}
          inicial={{ status: modal.registro.status, sharesCount: modal.registro.underlying?.sharesCount, portfolioId: modal.registro.portfolioId }}
          onGuardar={datos => guardar('coberturas', datos, modal.registro.id)}
          onCerrar={cerrar}
        />
      )}
      {modal?.tipo === 'patas' && <ModalPatas cobertura={modal.registro} onCerrar={cerrar} />}
      {modal?.tipo === 'eliminar-cobertura' && (
        <ModalConfirmar titulo="Eliminar cobertura" onCerrar={cerrar}
          mensaje={`La cobertura ${modal.registro.id} pasará a estado Cerrada y dejará de listarse. No se envían órdenes al broker.`}
          onConfirmar={() => eliminar('coberturas', [modal.registro.id])} />
      )}
      {modal?.tipo === 'eliminar-coberturas' && (
        <ModalConfirmar titulo={`Eliminar ${seleccion.length} coberturas`} onCerrar={cerrar}
          mensaje="Las coberturas seleccionadas se cierran en un solo proceso (DeleteMany). No se envían órdenes al broker."
          onConfirmar={() => eliminar('coberturas', seleccion)} />
      )}
    </section>
  );
}
