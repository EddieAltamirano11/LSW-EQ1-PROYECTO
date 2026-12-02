import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import VistaGestion from './VistaGestion';

const bitacora = (dataRes, extra = {}) => ({ ok: true, status: 200, json: async () => ({ success: true, messageUSR: 'OK', data: [{ principal: true, dataRes }], ...extra }) });

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('VistaGestion', () => {
  it('muestra las pestañas y carga la tabla de subyacentes desde el CRUD único', async () => {
    const fetcher = vi.fn().mockResolvedValue(bitacora([{ id: 'UND-AAPL', symbol: 'AAPL', companyName: 'Apple Inc.', spotPrice: 230, volatility: 0.25 }]));
    vi.stubGlobal('fetch', fetcher);
    render(<VistaGestion sesion={{ token: 't', databaseTarget: 'mongodb' }} urlBaseApi="http://api" />);
    expect(screen.getAllByRole('tab').map(tab => tab.textContent)).toEqual(['Screener 3 modos', 'Subyacentes', 'Coberturas', 'Bitácora']);
    fireEvent.click(screen.getByRole('tab', { name: /Subyacentes/ }));
    expect(await screen.findByText('Apple Inc.')).toBeTruthy();
    expect(fetcher.mock.calls[0][0]).toContain('entity=subyacentes&ProcessType=GetAll&DBServer=MongoDB');
  });

  it('abre el modal de alta, valida campos obligatorios y notifica el error de la API', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(bitacora([]))
      .mockResolvedValueOnce({ ok: false, status: 409, json: async () => ({ success: false, messageUSR: 'Ya existe un subyacente con el ticker MSFT.' }) });
    vi.stubGlobal('fetch', fetcher);
    render(<VistaGestion sesion={{ token: 't', databaseTarget: 'supabase' }} urlBaseApi="http://api" />);
    fireEvent.click(screen.getByRole('tab', { name: /Subyacentes/ }));
    await screen.findByText(/No hay subyacentes/);
    fireEvent.click(screen.getByRole('button', { name: /Nuevo/ }));
    fireEvent.click(screen.getByRole('button', { name: /Guardar/ }));
    expect(screen.getAllByText('Campo obligatorio.').length).toBe(3);
    fireEvent.change(screen.getByLabelText(/Ticker/), { target: { value: 'MSFT' } });
    fireEvent.change(screen.getByLabelText(/Empresa/), { target: { value: 'Microsoft' } });
    fireEvent.change(screen.getByLabelText(/Precio spot/), { target: { value: '420' } });
    fireEvent.click(screen.getByRole('button', { name: /Guardar/ }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByText('Ya existe un subyacente con el ticker MSFT.')).toBeTruthy();
    await waitFor(() => expect(fetcher.mock.calls[1][0]).toContain('ProcessType=AddOne&DBServer=Supabase'));
  });
});

describe('Notificaciones', () => {
  it('oculta el aviso de éxito a los 5 s aunque la vista vuelva a renderizar', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(bitacora([{ id: 'UND-AAPL', symbol: 'AAPL', companyName: 'Apple Inc.', spotPrice: 230 }])));
    render(<VistaGestion sesion={{ token: 't' }} urlBaseApi="http://api" />);
    fireEvent.click(screen.getByRole('tab', { name: /Subyacentes/ }));
    await vi.waitFor(() => screen.getByText('Apple Inc.'));
    fireEvent.click(screen.getByRole('button', { name: /Eliminar AAPL/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Eliminar$/ }));
    await vi.waitFor(() => screen.getByText('Registro eliminado'));
    for (let i = 0; i < 5; i++) { fireEvent.click(screen.getByRole('tab', { name: /Subyacentes/ })); await vi.advanceTimersByTimeAsync(1100); }
    expect(screen.queryByText('Registro eliminado')).toBeNull();
    vi.useRealTimers();
  });
});
