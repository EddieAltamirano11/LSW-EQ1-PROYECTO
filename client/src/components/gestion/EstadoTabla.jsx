import { AlertTriangle, Loader2 } from 'lucide-react';

// Fila de estado compartida por las tablas: cargando, error o sin registros.
export default function EstadoTabla({ columnas, cargando, error, vacio, textoVacio }) {
  if (cargando && vacio) {
    return (
      <tr><td colSpan={columnas} className="py-8 text-center text-[var(--ui-muted)]">
        <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" aria-hidden="true" />Consultando la API…
      </td></tr>
    );
  }
  if (error) {
    return (
      <tr><td colSpan={columnas} className="py-6 text-center text-red-800">
        <AlertTriangle className="mx-auto mb-2 h-5 w-5" aria-hidden="true" />{error}
      </td></tr>
    );
  }
  if (vacio) return <tr><td colSpan={columnas} className="py-6 text-center text-[var(--ui-muted)]">{textoVacio}</td></tr>;
  return null;
}
