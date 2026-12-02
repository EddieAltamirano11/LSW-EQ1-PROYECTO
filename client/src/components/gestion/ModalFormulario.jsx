import { useState } from 'react';
import { Save, X } from 'lucide-react';

// Formulario modal genérico: recibe la definición de campos y valida antes de enviar.
// campos: [{ nombre, etiqueta, tipo: 'text'|'number'|'select', opciones?, requerido?, min?, paso?, soloLectura? }]
export default function ModalFormulario({ titulo, descripcion, campos, inicial = {}, onGuardar, onCerrar, icono: Icono }) {
  const [valores, setValores] = useState(() => Object.fromEntries(campos.map(campo => [campo.nombre, inicial[campo.nombre] ?? ''])));
  const [errores, setErrores] = useState({});
  const [enviando, setEnviando] = useState(false);

  const validar = () => {
    const encontrados = {};
    for (const campo of campos) {
      const valor = valores[campo.nombre];
      if (campo.requerido && (valor === '' || valor === null)) encontrados[campo.nombre] = 'Campo obligatorio.';
      else if (campo.tipo === 'number' && valor !== '' && (!Number.isFinite(Number(valor)) || (campo.min !== undefined && Number(valor) < campo.min))) {
        encontrados[campo.nombre] = campo.min !== undefined ? `Debe ser un número ≥ ${campo.min}.` : 'Debe ser un número.';
      }
    }
    setErrores(encontrados);
    return Object.keys(encontrados).length === 0;
  };

  const enviar = async evento => {
    evento.preventDefault();
    if (!validar()) return;
    const datos = Object.fromEntries(campos.filter(campo => !campo.soloLectura && valores[campo.nombre] !== '')
      .map(campo => [campo.nombre, campo.tipo === 'number' ? Number(valores[campo.nombre]) : valores[campo.nombre]]));
    setEnviando(true);
    try { await onGuardar(datos); } catch { setEnviando(false); }
  };

  return (
    <div className="ui-overlay">
      <form className="ui-dialog max-w-lg" role="dialog" aria-labelledby="modal-formulario-titulo" onSubmit={enviar} noValidate>
        <header className="ui-dialog-header">
          <div className="flex min-w-0 items-start gap-2.5">
            {Icono && <span className="ui-section-icon"><Icono className="h-5 w-5" aria-hidden="true" /></span>}
            <div>
              <h2 id="modal-formulario-titulo" className="text-base font-semibold tracking-tight sm:text-lg">{titulo}</h2>
              {descripcion && <p className="mt-1 text-xs text-[var(--ui-muted)]">{descripcion}</p>}
            </div>
          </div>
          <button type="button" onClick={onCerrar} className="ui-button ui-icon-button" aria-label="Cerrar formulario">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>
        <div className="ui-dialog-body grid gap-3 sm:grid-cols-2">
          {campos.map(campo => (
            <label key={campo.nombre} className={campo.ancho === 'completo' ? 'sm:col-span-2' : ''}>
              <span className="ui-label text-xs font-semibold">{campo.etiqueta}{campo.requerido && ' *'}</span>
              {campo.tipo === 'select' ? (
                <select className="ui-field mt-1 h-9 w-full px-2 text-sm" value={valores[campo.nombre]} disabled={campo.soloLectura}
                  onChange={e => setValores(v => ({ ...v, [campo.nombre]: e.target.value }))}>
                  <option value="">Selecciona…</option>
                  {campo.opciones.map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
                </select>
              ) : (
                <input className="ui-field mt-1 h-9 w-full px-2 text-sm" type={campo.tipo === 'number' ? 'number' : 'text'}
                  step={campo.paso ?? 'any'} min={campo.min} value={valores[campo.nombre]} readOnly={campo.soloLectura}
                  aria-invalid={Boolean(errores[campo.nombre])}
                  onChange={e => setValores(v => ({ ...v, [campo.nombre]: e.target.value }))} />
              )}
              {errores[campo.nombre] && <span className="mt-1 block text-xs text-red-700">{errores[campo.nombre]}</span>}
            </label>
          ))}
        </div>
        <footer className="ui-dialog-footer flex justify-end gap-2">
          <button type="button" onClick={onCerrar} className="ui-button ui-button--inverse">Cancelar</button>
          <button type="submit" className="ui-button ui-button--primary gap-2" disabled={enviando}>
            <Save className="h-4 w-4" aria-hidden="true" />{enviando ? 'Guardando…' : 'Guardar'}
          </button>
        </footer>
      </form>
    </div>
  );
}
