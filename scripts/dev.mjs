// Arranca el backend (Express con nodemon) y el frontend (Vite) con un solo `npm run dev`, en Windows, Linux o macOS.
// Al terminar con Ctrl+C se detienen los dos procesos.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const faltan = [
  ['node_modules', 'npm ci'],
  ['client/node_modules', 'npm --prefix client ci'],
  ['.env', 'copia .env.example como .env y completa tus credenciales'],
].filter(([ruta]) => !existsSync(path.join(raiz, ruta)));
if (faltan.length) {
  console.error('Antes de npm run dev falta preparar el proyecto:');
  for (const [ruta, accion] of faltan) console.error(`  - ${ruta}: ${accion}`);
  process.exit(1);
}

const procesos = [
  ['API', ['run', 'dev:api']],
  ['WEB', ['--prefix', 'client', 'run', 'dev']],
].map(([etiqueta, argumentos]) => {
  // En Windows npm es npm.cmd y requiere la shell para ejecutarse.
  const hijo = spawn('npm', argumentos, { cwd: raiz, shell: process.platform === 'win32', stdio: ['inherit', 'pipe', 'pipe'] });
  const prefijo = (texto) => texto.toString().split(/\r?\n/).filter(Boolean).map((linea) => `[${etiqueta}] ${linea}`).join('\n');
  hijo.stdout.on('data', (dato) => {
    console.log(prefijo(dato));
    const enlace = /Local:\s+(http:\/\/\S+)/.exec(dato.toString());
    if (etiqueta === 'WEB' && enlace) {
      console.log(`\n  ➜  Abre la aplicación en ${enlace[1]}  (la API responde en http://localhost:3050)\n`);
    }
  });
  hijo.stderr.on('data', (dato) => console.error(prefijo(dato)));
  hijo.on('exit', (codigo) => {
    console.log(`[${etiqueta}] terminó${codigo === null ? '' : ` con código ${codigo}`}. Se detiene el otro proceso.`);
    detener();
  });
  return hijo;
});

let deteniendo = false;
function detener() {
  if (deteniendo) return;
  deteniendo = true;
  for (const hijo of procesos) {
    if (hijo.exitCode !== null) continue;
    if (process.platform === 'win32') spawn('taskkill', ['/pid', String(hijo.pid), '/t', '/f'], { stdio: 'ignore' });
    else hijo.kill('SIGINT');
  }
  setTimeout(() => process.exit(0), 1500).unref();
}
process.on('SIGINT', detener);
process.on('SIGTERM', detener);
