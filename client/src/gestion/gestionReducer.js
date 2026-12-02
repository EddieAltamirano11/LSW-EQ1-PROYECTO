// Modelo de la vista Gestión: un solo estado administrado por useReducer.
// Cada evento de la interfaz se traduce en una acción (dispatch) y el reducer calcula el nuevo estado.

export const ENTIDADES = ['subyacentes', 'coberturas', 'bitacora'];

export const ACCIONES = {
  CAMBIAR_PESTANA: 'CAMBIAR_PESTANA',
  CAMBIAR_BASE: 'CAMBIAR_BASE',
  CARGA_INICIADA: 'CARGA_INICIADA',
  CARGA_EXITOSA: 'CARGA_EXITOSA',
  CARGA_FALLIDA: 'CARGA_FALLIDA',
  REGISTRO_GUARDADO: 'REGISTRO_GUARDADO',
  REGISTROS_ELIMINADOS: 'REGISTROS_ELIMINADOS',
  ALTERNAR_SELECCION: 'ALTERNAR_SELECCION',
  LIMPIAR_SELECCION: 'LIMPIAR_SELECCION',
  ABRIR_MODAL: 'ABRIR_MODAL',
  CERRAR_MODAL: 'CERRAR_MODAL',
  NOTIFICAR: 'NOTIFICAR',
  DESCARTAR_NOTIFICACION: 'DESCARTAR_NOTIFICACION',
};

const coleccionVacia = () => ({ registros: [], cargando: false, error: null, actualizado: null });

export function estadoInicial(dbTarget = 'mongodb') {
  return {
    pestana: 'screener',
    dbTarget,
    colecciones: Object.fromEntries(ENTIDADES.map(entidad => [entidad, coleccionVacia()])),
    seleccion: [],
    modal: null,
    notificaciones: [],
    secuencia: 0,
  };
}

const idDe = registro => registro?.id ?? registro?._id;

function actualizarColeccion(estado, entidad, cambios) {
  return { ...estado, colecciones: { ...estado.colecciones, [entidad]: { ...estado.colecciones[entidad], ...cambios } } };
}

export function gestionReducer(estado, accion) {
  switch (accion.type) {
    case ACCIONES.CAMBIAR_PESTANA:
      return { ...estado, pestana: accion.pestana, seleccion: [] };
    case ACCIONES.CAMBIAR_BASE:
      // Otra base implica otros datos: se vacían las colecciones para no mezclar registros.
      return { ...estadoInicial(accion.dbTarget), pestana: estado.pestana, notificaciones: estado.notificaciones, secuencia: estado.secuencia };
    case ACCIONES.CARGA_INICIADA:
      return actualizarColeccion(estado, accion.entidad, { cargando: true, error: null });
    case ACCIONES.CARGA_EXITOSA:
      return actualizarColeccion(estado, accion.entidad, { cargando: false, registros: accion.registros, actualizado: accion.en ?? Date.now() });
    case ACCIONES.CARGA_FALLIDA:
      return actualizarColeccion(estado, accion.entidad, { cargando: false, error: accion.error });
    case ACCIONES.REGISTRO_GUARDADO: {
      const { registros } = estado.colecciones[accion.entidad];
      const id = idDe(accion.registro);
      const existe = registros.some(registro => idDe(registro) === id);
      const nuevos = existe ? registros.map(registro => (idDe(registro) === id ? accion.registro : registro)) : [accion.registro, ...registros];
      return { ...actualizarColeccion(estado, accion.entidad, { registros: nuevos }), modal: null };
    }
    case ACCIONES.REGISTROS_ELIMINADOS: {
      const ids = new Set(accion.ids);
      const { registros } = estado.colecciones[accion.entidad];
      return { ...actualizarColeccion(estado, accion.entidad, { registros: registros.filter(registro => !ids.has(idDe(registro))) }),
        seleccion: estado.seleccion.filter(id => !ids.has(id)), modal: null };
    }
    case ACCIONES.ALTERNAR_SELECCION:
      return { ...estado, seleccion: estado.seleccion.includes(accion.id)
        ? estado.seleccion.filter(id => id !== accion.id) : [...estado.seleccion, accion.id] };
    case ACCIONES.LIMPIAR_SELECCION:
      return { ...estado, seleccion: [] };
    case ACCIONES.ABRIR_MODAL:
      return { ...estado, modal: { tipo: accion.tipo, registro: accion.registro ?? null } };
    case ACCIONES.CERRAR_MODAL:
      return { ...estado, modal: null };
    case ACCIONES.NOTIFICAR: {
      const secuencia = estado.secuencia + 1;
      const notificacion = { id: secuencia, tipo: accion.tipo, titulo: accion.titulo, mensaje: accion.mensaje };
      return { ...estado, secuencia, notificaciones: [...estado.notificaciones, notificacion].slice(-4) };
    }
    case ACCIONES.DESCARTAR_NOTIFICACION:
      return { ...estado, notificaciones: estado.notificaciones.filter(notificacion => notificacion.id !== accion.id) };
    default:
      return estado;
  }
}
