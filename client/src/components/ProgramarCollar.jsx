import React, { useCallback, useEffect, useRef, useState } from 'react';

const hora = (fecha) => new Date(fecha).toLocaleString('es-MX', { timeZone: 'America/New_York' });
const NOMBRES = { WEBULL: 'Webull', IBKR: 'IBKR' };
// Programa el Auto-Collar para la próxima sesión regular del broker (Webull o IBKR).
export default function ProgramarCollar({ apiBase, token, database, vista, broker = 'WEBULL' }) {
  const nombre = NOMBRES[broker] ?? broker;
  const url = apiBase + '/api/v2/hedging/' + broker.toLowerCase() + '/programados';
  const [total, setTotal] = useState('');
  const [jobs, setJobs] = useState([]);
  const [mensaje, setMensaje] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const lock = useRef(false);
  const intento = useRef(null);
  const headers = useCallback(
    () => ({
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
      'x-database-selection': database,
    }),
    [token, database],
  );
  const cargar = useCallback(
    async (signal) => {
      const r = await fetch(url, { headers: headers(), signal });
      const data = await r.json();
      if (!r.ok) throw new Error(data.message || 'No se pudieron consultar las solicitudes.');
      if (!signal?.aborted) setJobs(data);
    },
    [url, headers],
  );
  useEffect(() => {
    setJobs([]);
    setMensaje('');
    const controller = new AbortController();
    const leer = () =>
      cargar(controller.signal).catch((e) => {
        if (!controller.signal.aborted) setMensaje(e.message);
      });
    leer();
    const timer = setInterval(leer, 30000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [cargar]);
  async function cambiar(id) {
    if (lock.current) return;
    lock.current = true;
    setOcupado(true);
    setMensaje('');
    try {
      let body;
      if (!id) {
        const datos = {
          symbol: vista.symbol,
          putContractSymbol: vista.put.contractSymbol,
          callContractSymbol: vista.call.contractSymbol,
          maxTotal: Number(total),
        };
        const firma = JSON.stringify([url, database, datos]);
        if (intento.current?.firma !== firma) intento.current = { firma, id: crypto.randomUUID() };
        body = JSON.stringify({ ...datos, requestId: intento.current.id });
      }
      const r = await fetch(id ? url + '/' + id : url, {
        method: id ? 'DELETE' : 'POST',
        headers: headers(),
        body,
      });
      if (!r.ok) throw new Error((await r.json()).message || 'No se pudo completar la solicitud.');
      setMensaje(id ? 'Solicitud cancelada.' : 'Consulta el estado y la apertura de tu solicitud abajo.');
      intento.current = null;
      await cargar();
    } catch (e) {
      setMensaje(e.message);
    } finally {
      lock.current = false;
      setOcupado(false);
    }
  }
  return (
    <section className="space-y-2 rounded-lg border p-3">
      <h4 className="font-bold">Programar para la próxima sesión de {nombre}</h4>
      {vista && (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            cambiar();
          }}
        >
          <p>
            Comprar 100 acciones de {vista.symbol} con put {vista.put.contractSymbol} y call{' '}
            {vista.call.contractSymbol}
            {broker === 'IBKR' ? ' (tres órdenes: put, acciones y call vendida)' : ''}. Se comprobarán los contratos,
            las cotizaciones y las posiciones durante la próxima sesión regular (9:30–16:00 ET). La solicitud vence
            al cierre.
          </p>
          <label className="block">
            Costo máximo total en USD (acciones + put − call, antes de comisiones)
            <input
              className="ui-input"
              type="number"
              min="0.01"
              step="0.01"
              required
              value={total}
              onChange={(e) => setTotal(e.target.value)}
            />
          </label>
          <button className="ui-btn" disabled={ocupado}>
            Programar autocollar
          </button>
        </form>
      )}
      {mensaje && <p role="status">{mensaje}</p>}
      {jobs.map((j) => (
        <div key={j._id} className="border-t py-2 text-sm">
          <strong>
            {j.symbol} · {j.status}
          </strong>{' '}
          · Apertura {hora(j.open)} ET · Límite USD {j.maxTotal}
          {j.message && <p>{j.message}</p>}
          {j.status === 'CONCILIAR' && (
            <p>
              Referencias en {nombre}:{' '}
              {Object.entries(j.ids ?? {})
                .map(([rol, id]) => `${rol} ${id}`)
                .join(' · ')}
              .
            </p>
          )}
          {['PENDIENTE', 'VALIDANDO'].includes(j.status) && (
            <button className="ui-btn" disabled={ocupado} onClick={() => cambiar(j._id)}>
              Cancelar solicitud
            </button>
          )}
        </div>
      ))}
    </section>
  );
}
