import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef } from 'react';
import { ACCIONES, estadoInicial, gestionReducer } from './gestionReducer';
import { ejecutarProceso, registrosDe } from '../services/crudApi';

// Controlador de la vista Gestión (MVC por eventos): las vistas disparan eventos (cargar, guardar, eliminar)
// y este contexto ejecuta el proceso en la API, actualiza el modelo con dispatch y emite la notificación.

const GestionContext = createContext(null);

export function GestionProvider({ apiBase, token, dbTarget = 'mongodb', children }) {
  const [estado, dispatch] = useReducer(gestionReducer, dbTarget, estadoInicial);
  const cancelaciones = useRef(new Map());

  const notificar = useCallback((tipo, titulo, mensaje) => dispatch({ type: ACCIONES.NOTIFICAR, tipo, titulo, mensaje }), []);

  const proceso = useCallback((entity, processType, { params, body, signal } = {}) => ejecutarProceso({
    apiBase, token, entity, processType, dbTarget: estado.dbTarget, params, body, signal,
  }), [apiBase, token, estado.dbTarget]);

  const cargar = useCallback(async (entidad, params) => {
    cancelaciones.current.get(entidad)?.abort();
    const controlador = new AbortController();
    cancelaciones.current.set(entidad, controlador);
    dispatch({ type: ACCIONES.CARGA_INICIADA, entidad });
    try {
      const bitacora = await proceso(entidad, 'GetAll', { params, signal: controlador.signal });
      dispatch({ type: ACCIONES.CARGA_EXITOSA, entidad, registros: registrosDe(bitacora) });
    } catch (error) {
      if (error.name === 'AbortError') return;
      dispatch({ type: ACCIONES.CARGA_FALLIDA, entidad, error: error.message });
      notificar('error', `No se pudo cargar ${entidad}`, error.message);
    }
  }, [proceso, notificar]);

  // Alta o edición de un registro: AddOne cuando no trae id, UpdateOne cuando sí.
  const guardar = useCallback(async (entidad, datos, id) => {
    const processType = id ? 'UpdateOne' : 'AddOne';
    try {
      const bitacora = await proceso(entidad, processType, { params: { id }, body: datos });
      const [registro] = registrosDe(bitacora);
      dispatch({ type: ACCIONES.REGISTRO_GUARDADO, entidad, registro });
      notificar('exito', id ? 'Registro actualizado' : 'Registro creado', bitacora.messageUSR);
      return registro;
    } catch (error) {
      notificar('error', id ? 'No se pudo actualizar' : 'No se pudo crear', error.message);
      throw error;
    }
  }, [proceso, notificar]);

  const eliminar = useCallback(async (entidad, ids) => {
    const varios = ids.length > 1;
    try {
      const bitacora = varios
        ? await proceso(entidad, 'DeleteMany', { body: { ids } })
        : await proceso(entidad, 'DeleteOne', { params: { id: ids[0] } });
      dispatch({ type: ACCIONES.REGISTROS_ELIMINADOS, entidad, ids });
      notificar('exito', varios ? `${ids.length} registros eliminados` : 'Registro eliminado', bitacora.messageUSR);
    } catch (error) {
      notificar('error', 'No se pudo eliminar', error.message);
    }
  }, [proceso, notificar]);

  useEffect(() => () => cancelaciones.current.forEach(controlador => controlador.abort()), []);

  const valor = useMemo(() => ({ estado, dispatch, cargar, guardar, eliminar, proceso, notificar, apiBase, token }),
    [estado, cargar, guardar, eliminar, proceso, notificar, apiBase, token]);
  return <GestionContext.Provider value={valor}>{children}</GestionContext.Provider>;
}

// Hook personalizado para que cualquier componente de la vista consuma el estado y los eventos.
export function useGestion() {
  const contexto = useContext(GestionContext);
  if (!contexto) throw new Error('useGestion debe usarse dentro de GestionProvider.');
  return contexto;
}
