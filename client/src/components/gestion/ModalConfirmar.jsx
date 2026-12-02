import { useState } from 'react';
import { Trash2, X } from 'lucide-react';

export default function ModalConfirmar({ titulo, mensaje, textoConfirmar = 'Eliminar', onConfirmar, onCerrar }) {
  const [procesando, setProcesando] = useState(false);
  const confirmar = async () => {
    setProcesando(true);
    try { await onConfirmar(); } finally { setProcesando(false); }
  };
  return (
    <div className="ui-overlay">
      <div className="ui-dialog max-w-md" role="alertdialog" aria-labelledby="confirmar-titulo" aria-describedby="confirmar-mensaje">
        <header className="ui-dialog-header">
          <h2 id="confirmar-titulo" className="text-base font-semibold tracking-tight">{titulo}</h2>
          <button type="button" onClick={onCerrar} className="ui-button ui-icon-button" aria-label="Cancelar">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>
        <p id="confirmar-mensaje" className="ui-dialog-body text-sm leading-relaxed text-[var(--ui-muted)]">{mensaje}</p>
        <footer className="ui-dialog-footer flex justify-end gap-2">
          <button type="button" onClick={onCerrar} className="ui-button ui-button--inverse" autoFocus>Cancelar</button>
          <button type="button" onClick={confirmar} disabled={procesando} className="ui-button ui-button--warning gap-2">
            <Trash2 className="h-4 w-4" aria-hidden="true" />{procesando ? 'Procesando…' : textoConfirmar}
          </button>
        </footer>
      </div>
    </div>
  );
}
