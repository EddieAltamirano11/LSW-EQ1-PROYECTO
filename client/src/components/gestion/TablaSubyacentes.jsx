import { useEffect, useMemo, useState } from 'react';
import { Building2, Pencil, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import { useGestion } from '../../gestion/GestionContext';
import { ACCIONES } from '../../gestion/gestionReducer';
import ModalFormulario from './ModalFormulario';
import ModalConfirmar from './ModalConfirmar';
import EstadoTabla from './EstadoTabla';

const CAMPOS = [
  { nombre: 'symbol', etiqueta: 'Ticker', tipo: 'text', requerido: true },
  { nombre: 'companyName', etiqueta: 'Empresa', tipo: 'text', requerido: true },
  { nombre: 'spotPrice', etiqueta: 'Precio spot (USD)', tipo: 'number', requerido: true, min: 0.01 },
  { nombre: 'volatility', etiqueta: 'Volatilidad anual (0-1)', tipo: 'number', min: 0 },
  { nombre: 'sector', etiqueta: 'Sector', tipo: 'text', ancho: 'completo' },
];

const usd = valor => (Number.isFinite(Number(valor)) ? `$${Number(valor).toFixed(2)}` : '—');

export default function TablaSubyacentes() {
  const { estado, dispatch, cargar, guardar, eliminar } = useGestion();
  const { registros, cargando, error } = estado.colecciones.subyacentes;
  const [filtro, setFiltro] = useState('');

  useEffect(() => { cargar('subyacentes'); }, [cargar, estado.dbTarget]);

  const visibles = useMemo(() => {
    const texto = filtro.trim().toLowerCase();
    return texto ? registros.filter(r => `${r.symbol} ${r.companyName}`.toLowerCase().includes(texto)) : registros;
  }, [registros, filtro]);

  const { modal } = estado;
  const cerrar = () => dispatch({ type: ACCIONES.CERRAR_MODAL });

  return (
    <section aria-labelledby="titulo-subyacentes" className="ui-panel p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="titulo-subyacentes" className="mr-auto text-base font-semibold">Activos subyacentes</h2>
        <label className="relative">
          <span className="sr-only">Buscar subyacente</span>
          <Search className="pointer-events-none absolute left-2 top-2.5 h-4 w-4 text-[var(--ui-muted)]" aria-hidden="true" />
          <input className="ui-field h-9 w-48 pl-8 pr-2 text-sm" placeholder="Buscar ticker o empresa" value={filtro} onChange={e => setFiltro(e.target.value)} />
        </label>
        <button type="button" className="ui-button ui-button--inverse gap-2" onClick={() => cargar('subyacentes')} disabled={cargando}>
          <RefreshCw className={`h-4 w-4 ${cargando ? 'animate-spin' : ''}`} aria-hidden="true" />Actualizar
        </button>
        <button type="button" className="ui-button ui-button--primary gap-2" onClick={() => dispatch({ type: ACCIONES.ABRIR_MODAL, tipo: 'subyacente' })}>
          <Plus className="h-4 w-4" aria-hidden="true" />Nuevo
        </button>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="ranking-table w-full text-left text-sm tabular-nums">
          <thead className="text-xs uppercase text-[var(--ui-muted)]">
            <tr><th>Ticker</th><th>Empresa</th><th className="text-right">Spot</th><th className="text-right">Volatilidad</th><th>Sector</th><th className="text-right">Acciones</th></tr>
          </thead>
          <tbody>
            <EstadoTabla columnas={6} cargando={cargando} error={error} vacio={!visibles.length} textoVacio="No hay subyacentes registrados en esta base." />
            {!error && visibles.map(registro => (
              <tr key={registro.id} className="border-t border-[var(--ui-border)]">
                <td className="font-semibold">{registro.symbol}</td>
                <td>{registro.companyName}</td>
                <td className="text-right">{usd(registro.spotPrice)}</td>
                <td className="text-right">{Number.isFinite(Number(registro.volatility)) ? `${(registro.volatility * 100).toFixed(1)} %` : '—'}</td>
                <td>{registro.sector ?? '—'}</td>
                <td className="whitespace-nowrap text-right">
                  <button type="button" className="ui-button ui-icon-button" aria-label={`Editar ${registro.symbol}`}
                    onClick={() => dispatch({ type: ACCIONES.ABRIR_MODAL, tipo: 'subyacente', registro })}>
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button type="button" className="ui-button ui-icon-button ml-1" aria-label={`Eliminar ${registro.symbol}`}
                    onClick={() => dispatch({ type: ACCIONES.ABRIR_MODAL, tipo: 'eliminar-subyacente', registro })}>
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modal?.tipo === 'subyacente' && (
        <ModalFormulario
          icono={Building2}
          titulo={modal.registro ? `Editar ${modal.registro.symbol}` : 'Nuevo subyacente'}
          descripcion={`Se guarda en ${estado.dbTarget === 'supabase' ? 'Supabase (tbl_underlyings)' : 'MongoDB (underlyings)'}.`}
          campos={modal.registro ? CAMPOS.map(c => (c.nombre === 'symbol' ? { ...c, soloLectura: true } : c)) : CAMPOS}
          inicial={modal.registro ?? {}}
          onGuardar={datos => guardar('subyacentes', datos, modal.registro?.id)}
          onCerrar={cerrar}
        />
      )}
      {modal?.tipo === 'eliminar-subyacente' && (
        <ModalConfirmar
          titulo={`Eliminar ${modal.registro.symbol}`}
          mensaje={`Se dará de baja ${modal.registro.companyName} en la base activa. Las coberturas ya registradas no se modifican.`}
          onConfirmar={() => eliminar('subyacentes', [modal.registro.id])}
          onCerrar={cerrar}
        />
      )}
    </section>
  );
}
