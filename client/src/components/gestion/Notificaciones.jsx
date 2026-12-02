import { useEffect, useRef } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useGestion } from '../../gestion/GestionContext';
import { ACCIONES } from '../../gestion/gestionReducer';

const ICONOS = { exito: CheckCircle2, error: AlertTriangle, info: Info };
const ESTILOS = {
  exito: 'border-[var(--ui-green)] bg-[var(--ui-soft)] text-[var(--ui-forest)]',
  error: 'border-red-700 bg-red-50 text-red-900',
  info: 'border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-ink)]',
};

function Aviso({ notificacion, onCerrar }) {
  const Icono = ICONOS[notificacion.tipo] ?? Info;
  // La referencia evita reiniciar el temporizador cada vez que el padre vuelve a renderizar.
  const cerrarRef = useRef(onCerrar);
  cerrarRef.current = onCerrar;
  useEffect(() => {
    if (notificacion.tipo === 'error') return undefined;
    const temporizador = setTimeout(() => cerrarRef.current(), 5000);
    return () => clearTimeout(temporizador);
  }, [notificacion.id, notificacion.tipo]);
  return (
    <div role={notificacion.tipo === 'error' ? 'alert' : 'status'}
      className={`flex w-80 max-w-[90vw] items-start gap-2 rounded-lg border-l-4 p-3 text-sm shadow-lg ${ESTILOS[notificacion.tipo]}`}>
      <Icono className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{notificacion.titulo}</p>
        {notificacion.mensaje && <p className="mt-0.5 break-words text-xs leading-relaxed">{notificacion.mensaje}</p>}
      </div>
      <button type="button" onClick={onCerrar} className="shrink-0 rounded p-0.5 hover:bg-black/5" aria-label="Cerrar aviso">
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

// Pila de avisos: los de éxito se ocultan solos; los errores permanecen hasta que el usuario los cierra.
export default function Notificaciones() {
  const { estado, dispatch } = useGestion();
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex flex-col gap-2" aria-live="polite">
      {estado.notificaciones.map(notificacion => (
        <div key={notificacion.id} className="pointer-events-auto">
          <Aviso notificacion={notificacion}
            onCerrar={() => dispatch({ type: ACCIONES.DESCARTAR_NOTIFICACION, id: notificacion.id })} />
        </div>
      ))}
    </div>
  );
}
