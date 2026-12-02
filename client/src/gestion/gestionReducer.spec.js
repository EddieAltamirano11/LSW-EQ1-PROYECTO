import { describe, expect, it } from 'vitest';
import { ACCIONES, estadoInicial, gestionReducer } from './gestionReducer';

const aplicar = (estado, ...acciones) => acciones.reduce(gestionReducer, estado);

describe('gestionReducer', () => {
  it('registra el ciclo de carga de una colección', () => {
    let estado = aplicar(estadoInicial('supabase'), { type: ACCIONES.CARGA_INICIADA, entidad: 'subyacentes' });
    expect(estado.dbTarget).toBe('supabase');
    expect(estado.colecciones.subyacentes.cargando).toBe(true);
    estado = gestionReducer(estado, { type: ACCIONES.CARGA_EXITOSA, entidad: 'subyacentes', registros: [{ id: 'A' }], en: 1 });
    expect(estado.colecciones.subyacentes).toEqual({ registros: [{ id: 'A' }], cargando: false, error: null, actualizado: 1 });
    estado = gestionReducer(estado, { type: ACCIONES.CARGA_FALLIDA, entidad: 'subyacentes', error: 'sin red' });
    expect(estado.colecciones.subyacentes.error).toBe('sin red');
    expect(estado.colecciones.subyacentes.registros).toEqual([{ id: 'A' }]);
  });

  it('inserta, reemplaza y elimina registros y cierra el modal', () => {
    let estado = aplicar(estadoInicial(),
      { type: ACCIONES.CARGA_EXITOSA, entidad: 'coberturas', registros: [{ id: 1, status: 'ACTIVE' }, { id: 2 }] },
      { type: ACCIONES.ABRIR_MODAL, tipo: 'cobertura', registro: { id: 1 } },
      { type: ACCIONES.REGISTRO_GUARDADO, entidad: 'coberturas', registro: { id: 1, status: 'CLOSED' } });
    expect(estado.modal).toBeNull();
    expect(estado.colecciones.coberturas.registros[0]).toEqual({ id: 1, status: 'CLOSED' });
    estado = aplicar(estado, { type: ACCIONES.REGISTRO_GUARDADO, entidad: 'coberturas', registro: { id: 3 } });
    expect(estado.colecciones.coberturas.registros.map(r => r.id)).toEqual([3, 1, 2]);
    estado = aplicar(estado, { type: ACCIONES.ALTERNAR_SELECCION, id: 1 }, { type: ACCIONES.ALTERNAR_SELECCION, id: 2 },
      { type: ACCIONES.REGISTROS_ELIMINADOS, entidad: 'coberturas', ids: [1, 2] });
    expect(estado.colecciones.coberturas.registros.map(r => r.id)).toEqual([3]);
    expect(estado.seleccion).toEqual([]);
  });

  it('cambiar de base vacía las colecciones pero conserva pestaña y avisos', () => {
    const estado = aplicar(estadoInicial(),
      { type: ACCIONES.CAMBIAR_PESTANA, pestana: 'bitacora' },
      { type: ACCIONES.CARGA_EXITOSA, entidad: 'bitacora', registros: [{ id: 'x' }] },
      { type: ACCIONES.NOTIFICAR, tipo: 'exito', titulo: 'Hecho' },
      { type: ACCIONES.CAMBIAR_BASE, dbTarget: 'supabase' });
    expect(estado.pestana).toBe('bitacora');
    expect(estado.dbTarget).toBe('supabase');
    expect(estado.colecciones.bitacora.registros).toEqual([]);
    expect(estado.notificaciones).toHaveLength(1);
  });

  it('mantiene a lo más cuatro avisos con identificador incremental', () => {
    let estado = estadoInicial();
    for (let i = 0; i < 6; i++) estado = gestionReducer(estado, { type: ACCIONES.NOTIFICAR, tipo: 'info', titulo: `n${i}` });
    expect(estado.notificaciones.map(n => n.id)).toEqual([3, 4, 5, 6]);
    estado = gestionReducer(estado, { type: ACCIONES.DESCARTAR_NOTIFICACION, id: 4 });
    expect(estado.notificaciones.map(n => n.id)).toEqual([3, 5, 6]);
  });
});
