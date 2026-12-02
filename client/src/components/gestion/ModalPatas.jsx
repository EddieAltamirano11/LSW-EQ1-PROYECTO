import { useCallback, useEffect, useState } from 'react';
import { Check, Layers, Loader2, Pencil, Trash2, X } from 'lucide-react';
import { useGestion } from '../../gestion/GestionContext';
import { registrosDe } from '../../services/crudApi';

const ROLES = { UNDERLYING: 'Acciones', HEDGE_FLOOR: 'Put protector', FINANCE_CEILING: 'Call financiador', STOCK: 'Acciones', LONG_PUT: 'Put largo', SHORT_CALL: 'Call corto' };

// CRUD del subdocumento legs (arreglo de objetos) de una cobertura: consultar, editar cantidad/precio y eliminar.
export default function ModalPatas({ cobertura, onCerrar }) {
  const { proceso, notificar } = useGestion();
  const [patas, setPatas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [edicion, setEdicion] = useState(null);

  const cargarPatas = useCallback(async () => {
    setCargando(true);
    try {
      setPatas(registrosDe(await proceso('patas', 'GetAll', { params: { id: cobertura.id } })));
    } catch (error) {
      notificar('error', 'No se pudieron consultar las patas', error.message);
    } finally {
      setCargando(false);
    }
  }, [proceso, notificar, cobertura.id]);

  useEffect(() => { cargarPatas(); }, [cargarPatas]);

  const guardarPata = async () => {
    try {
      const cambios = { quantity: Number(edicion.quantity), entryPrice: Number(edicion.entryPrice) };
      if (!(cambios.quantity >= 1) || !(cambios.entryPrice >= 0)) throw new Error('Cantidad ≥ 1 y precio ≥ 0.');
      await proceso('patas', 'UpdateOne', { params: { id: cobertura.id, legId: edicion.legId }, body: cambios });
      notificar('exito', 'Pata actualizada', edicion.legId);
      setEdicion(null);
      cargarPatas();
    } catch (error) {
      notificar('error', 'No se pudo actualizar la pata', error.message);
    }
  };

  const eliminarPata = async legId => {
    try {
      await proceso('patas', 'DeleteOne', { params: { id: cobertura.id, legId } });
      notificar('exito', 'Pata eliminada', legId);
      setPatas(actuales => actuales.filter(pata => pata.legId !== legId));
    } catch (error) {
      notificar('error', 'No se pudo eliminar la pata', error.message);
    }
  };

  return (
    <div className="ui-overlay">
      <div className="ui-dialog max-w-3xl" role="dialog" aria-labelledby="patas-titulo">
        <header className="ui-dialog-header">
          <div className="flex items-start gap-2.5">
            <span className="ui-section-icon"><Layers className="h-5 w-5" aria-hidden="true" /></span>
            <div>
              <h2 id="patas-titulo" className="text-base font-semibold tracking-tight sm:text-lg">Patas de {cobertura.underlying?.symbol}</h2>
              <p className="mt-1 text-xs text-[var(--ui-muted)]">{cobertura.id} · subdocumento legs</p>
            </div>
          </div>
          <button type="button" onClick={onCerrar} className="ui-button ui-icon-button" aria-label="Cerrar patas">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>
        <div className="ui-dialog-body overflow-x-auto">
          {cargando ? (
            <p className="py-6 text-center text-sm text-[var(--ui-muted)]"><Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" aria-hidden="true" />Consultando patas…</p>
          ) : (
            <table className="ranking-table w-full text-left text-sm tabular-nums">
              <thead className="text-xs uppercase text-[var(--ui-muted)]">
                <tr><th>Rol</th><th>Contrato</th><th className="text-right">Strike</th><th className="text-right">Cantidad</th><th className="text-right">Precio</th><th>Orden</th><th className="text-right">Opciones</th></tr>
              </thead>
              <tbody>
                {!patas.length && <tr><td colSpan={7} className="py-6 text-center text-[var(--ui-muted)]">La cobertura no tiene patas.</td></tr>}
                {patas.map(pata => {
                  const editando = edicion?.legId === pata.legId;
                  return (
                    <tr key={pata.legId} className="border-t border-[var(--ui-border)]">
                      <td className="font-semibold">{ROLES[pata.legRole] ?? pata.legRole}</td>
                      <td className="font-mono text-xs">{pata.contractSymbol ?? 'Acción'}</td>
                      <td className="text-right">{pata.strike ?? '—'}</td>
                      <td className="text-right">
                        {editando
                          ? <input aria-label="Cantidad" type="number" min="1" className="ui-field h-8 w-20 px-1 text-right" value={edicion.quantity} onChange={e => setEdicion(v => ({ ...v, quantity: e.target.value }))} />
                          : pata.quantity}
                      </td>
                      <td className="text-right">
                        {editando
                          ? <input aria-label="Precio de entrada" type="number" min="0" step="0.01" className="ui-field h-8 w-24 px-1 text-right" value={edicion.entryPrice} onChange={e => setEdicion(v => ({ ...v, entryPrice: e.target.value }))} />
                          : `$${Number(pata.entryPrice).toFixed(2)}`}
                      </td>
                      <td className="text-xs">{pata.orderStatus ?? (pata.brokerOrderId ? 'Enviada' : 'Registro')}</td>
                      <td className="whitespace-nowrap text-right">
                        {editando ? (
                          <>
                            <button type="button" className="ui-button ui-icon-button" aria-label="Guardar pata" onClick={guardarPata}><Check className="h-4 w-4" aria-hidden="true" /></button>
                            <button type="button" className="ui-button ui-icon-button ml-1" aria-label="Cancelar edición" onClick={() => setEdicion(null)}><X className="h-4 w-4" aria-hidden="true" /></button>
                          </>
                        ) : (
                          <>
                            <button type="button" className="ui-button ui-icon-button" aria-label={`Editar ${pata.legId}`}
                              onClick={() => setEdicion({ legId: pata.legId, quantity: pata.quantity, entryPrice: pata.entryPrice })}>
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button type="button" className="ui-button ui-icon-button ml-1" aria-label={`Eliminar ${pata.legId}`} onClick={() => eliminarPata(pata.legId)}>
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
