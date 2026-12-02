import { Building2, Database, ListChecks, ScrollText, ShieldCheck } from 'lucide-react';
import { GestionProvider, useGestion } from '../gestion/GestionContext';
import { ACCIONES } from '../gestion/gestionReducer';
import { databaseOptions } from '../sessionTargets';
import PanelScreenerModos from './gestion/PanelScreenerModos';
import TablaSubyacentes from './gestion/TablaSubyacentes';
import TablaCoberturas from './gestion/TablaCoberturas';
import TablaBitacora from './gestion/TablaBitacora';
import Notificaciones from './gestion/Notificaciones';

const PESTANAS = [
  { id: 'screener', etiqueta: 'Screener 3 modos', icono: ListChecks, Vista: PanelScreenerModos },
  { id: 'subyacentes', etiqueta: 'Subyacentes', icono: Building2, Vista: TablaSubyacentes },
  { id: 'coberturas', etiqueta: 'Coberturas', icono: ShieldCheck, Vista: TablaCoberturas },
  { id: 'bitacora', etiqueta: 'Bitácora', icono: ScrollText, Vista: TablaBitacora },
];

function Contenido() {
  const { estado, dispatch } = useGestion();
  const activa = PESTANAS.find(p => p.id === estado.pestana) ?? PESTANAS[0];
  const { Vista } = activa;

  return (
    <div className="mx-auto w-full max-w-7xl p-3 sm:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Procesos de gestión" className="ui-segments grid-flow-col auto-cols-max overflow-x-auto">
          {PESTANAS.map(({ id, etiqueta, icono: Icono }) => (
            <button key={id} id={`gestion-${id}`} type="button" role="tab" aria-selected={estado.pestana === id} aria-controls={`panel-gestion-${id}`}
              className="ui-option flex items-center gap-2 px-3" onClick={() => dispatch({ type: ACCIONES.CAMBIAR_PESTANA, pestana: id })}>
              <Icono className="h-4 w-4" aria-hidden="true" />{etiqueta}
            </button>
          ))}
        </div>
        <label className="ml-auto flex items-center gap-2 text-xs font-semibold">
          <Database className="h-4 w-4 text-[var(--ui-green)]" aria-hidden="true" />Base de datos
          <select className="ui-field h-9 px-2 text-sm" value={estado.dbTarget}
            onChange={e => dispatch({ type: ACCIONES.CAMBIAR_BASE, dbTarget: e.target.value })}>
            {databaseOptions.map(op => <option key={op.value} value={op.value}>{op.label} {op.detail}</option>)}
          </select>
        </label>
      </div>
      <div role="tabpanel" id={`panel-gestion-${activa.id}`} aria-labelledby={`gestion-${activa.id}`} className="mt-4">
        <Vista />
      </div>
      <Notificaciones />
    </div>
  );
}

// Vista Gestión: TabPages con los CRUD (subyacentes, coberturas y sus patas), el screener de 3 modos y la bitácora.
export default function VistaGestion({ sesion, urlBaseApi }) {
  return (
    <GestionProvider apiBase={urlBaseApi} token={sesion?.token} dbTarget={sesion?.databaseTarget ?? 'mongodb'}>
      <Contenido />
    </GestionProvider>
  );
}
