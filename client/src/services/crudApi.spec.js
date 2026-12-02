import { describe, expect, it, vi } from 'vitest';
import { ejecutarProceso, ErrorDeProceso, registrosDe, urlDeProceso } from './crudApi';
import { filasDeRespuesta } from '../components/gestion/PanelScreenerModos';

const respuesta = (status, cuerpo) => ({ ok: status < 400, status, json: async () => cuerpo });

describe('cliente del CRUD único', () => {
  it('arma la URL con entity, ProcessType, DBServer y parámetros no vacíos', () => {
    const url = urlDeProceso('http://api/', { entity: 'patas', processType: 'DeleteOne', dbTarget: 'supabase', params: { id: 'S1', legId: 'L1', vacio: '' } });
    expect(url).toBe('http://api/api/v2/crud?entity=patas&ProcessType=DeleteOne&DBServer=Supabase&id=S1&legId=L1');
  });

  it('usa GET sin cuerpo para lecturas y POST con cuerpo para escrituras', async () => {
    const fetcher = vi.fn().mockResolvedValue(respuesta(200, { success: true, data: [{ principal: true, dataRes: [{ id: 1 }] }] }));
    const bitacora = await ejecutarProceso({ apiBase: 'http://api', token: 't', entity: 'subyacentes', processType: 'GetAll', dbTarget: 'mongodb', fetcher });
    expect(fetcher.mock.calls[0][1].method).toBe('GET');
    expect(fetcher.mock.calls[0][1].body).toBeUndefined();
    expect(fetcher.mock.calls[0][1].headers.Authorization).toBe('Bearer t');
    expect(registrosDe(bitacora)).toEqual([{ id: 1 }]);
    await ejecutarProceso({ apiBase: 'http://api', entity: 'subyacentes', processType: 'AddOne', body: { symbol: 'A' }, fetcher });
    expect(fetcher.mock.calls[1][1]).toMatchObject({ method: 'POST', body: '{"symbol":"A"}' });
  });

  it('convierte la bitácora fallida y la falta de red en ErrorDeProceso con mensaje para el usuario', async () => {
    const fallida = vi.fn().mockResolvedValue(respuesta(400, { success: false, messageUSR: 'symbol es obligatorio.' }));
    await expect(ejecutarProceso({ apiBase: 'x', entity: 'subyacentes', processType: 'AddOne', fetcher: fallida }))
      .rejects.toMatchObject({ name: 'ErrorDeProceso', status: 400, message: 'symbol es obligatorio.' });
    const sinRed = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(ejecutarProceso({ apiBase: 'x', entity: 'subyacentes', processType: 'GetAll', fetcher: sinRed }))
      .rejects.toBeInstanceOf(ErrorDeProceso);
  });
});

describe('filas del screener de 3 modos', () => {
  it('usa results en FREE/BY_TICKER y adapta candidates en BY_STRATEGY', () => {
    expect(filasDeRespuesta({ results: [{ ticker: 'A', strategy: 'PROTECTIVE_PUT' }] })).toEqual([{ ticker: 'A', strategy: 'PROTECTIVE_PUT' }]);
    const filas = filasDeRespuesta({ candidates: [{ symbol: 'B', score: 70, strategies: { COLLAR_SPREAD: { score: 75, nivel: 'ALTA', metrics: { breakEven: 101 } } } }] });
    expect(filas).toEqual([{ ticker: 'B', strategy: 'COLLAR_SPREAD', score: 75, nivel: 'ALTA', confluence: 70, metrics: { breakEven: 101 } }]);
    expect(filasDeRespuesta(null)).toEqual([]);
  });
});
