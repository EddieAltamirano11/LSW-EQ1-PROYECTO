// API v1: alias obsoleto de la API v2. No contiene lógica propia; el código vive en src/api/v2.
// El código original de la v1 se conserva, congelado y sin cargarse, en esta misma carpeta (ver README.md).
// Encabezados: Deprecation (RFC 9745), Sunset (RFC 8594) y Link con la ruta sucesora en v2.

export const PREFIJO_V1 = '/api/v1';
export const PREFIJO_V2 = '/api/v2';
export const FECHA_OBSOLESCENCIA = new Date('2026-12-04T00:00:00Z');
export const FECHA_RETIRO = new Date('2027-06-30T23:59:59Z');

// Se registra antes de la autenticación para que también los errores (401, 404) lleven los encabezados.
export function encabezadosObsolescenciaV1(req, res, next) {
  const sucesora = PREFIJO_V2 + req.url.split('?')[0].replace(/\/$/, '');
  res.setHeader('Deprecation', `@${Math.floor(FECHA_OBSOLESCENCIA.getTime() / 1000)}`);
  res.setHeader('Sunset', FECHA_RETIRO.toUTCString());
  res.setHeader('Link', `<${sucesora || PREFIJO_V2}>; rel="successor-version"`);
  next();
}

// Monta en /api/v1 el mismo router que atiende /api/v2.
export default function aliasV1(app, routerV2) {
  app.use(PREFIJO_V1, routerV2);
}
