import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { startLoginServer } from './helpers/login-server.js';

// /api/v2 es la versión oficial; /api/v1 es un alias obsoleto con la misma implementación.
let server;
before(async () => { server = await startLoginServer('/api/v2'); });
after(async () => { await server?.close(); });

const sinTiempo = ({ uptime, timestamp, ...resto }) => resto;

test('v1 responde lo mismo que v2 y anuncia su obsolescencia con la ruta sucesora', async () => {
  const [v2, v1] = await Promise.all([fetch(`${server.origin}/api/v2/health`), fetch(`${server.origin}/api/v1/health`)]);
  assert.equal(v1.status, 200);
  assert.deepEqual(sinTiempo(await v1.json()), sinTiempo(await v2.json()));
  assert.match(v1.headers.get('deprecation'), /^@\d+$/);
  assert.match(v1.headers.get('sunset'), /2027/);
  assert.equal(v1.headers.get('link'), '</api/v2/health>; rel="successor-version"');
  for (const encabezado of ['deprecation', 'sunset', 'link']) assert.equal(v2.headers.get(encabezado), null);
});

test('los errores de v1 conservan el código de v2 y también llevan los encabezados', async () => {
  const encabezados = { headers: { Authorization: 'Bearer token-invalido' } };
  const [v2, v1] = await Promise.all([
    fetch(`${server.origin}/api/v2/auth/session`, encabezados), fetch(`${server.origin}/api/v1/auth/session`, encabezados),
  ]);
  assert.equal(v1.status, v2.status);
  assert.equal(v1.status, 401);
  assert.equal(v1.headers.get('link'), '</api/v2/auth/session>; rel="successor-version"');
});

test('el contrato se publica en v2 y declara /api/v2 como servidor', async () => {
  const spec = await (await fetch(`${server.origin}/api/v2/spec.json`)).json();
  assert.ok(spec.servers.some((s) => s.url.endsWith('/api/v2')));
  assert.ok(!spec.servers.some((s) => s.url.endsWith('/api/v1')));
  const alias = await fetch(`${server.origin}/api/v1/spec.json`);
  assert.equal(alias.status, 200);
  assert.ok(alias.headers.get('deprecation'));
});
