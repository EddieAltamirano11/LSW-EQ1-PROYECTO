# Propuesta: migrar toda la API de v1 a v2

## Why

La API v2 publica todos los endpoints, pero su código vive en `src/api/v1` y v2 lo importa en 15 puntos; el frontend todavía llama a `/api/v1` en 11 lugares. La guía del curso pide que v2 sea la versión vigente y aislada, y que v1 quede solo como antecedente. Mantener dos rutas con un mismo código ambiguo dificulta explicar la arquitectura y mantenerla.

## What Changes

- Todo el código de la API (controladores, modelos, repositorios, rutas, servicios y validadores) pasa a `src/api/v2`. `src/api/v1` deja de contener lógica.
- `/api/v2` es la versión oficial: documentación (`/api/v2/docs`), contrato (`/api/v2/spec.json`), health y descriptor.
- `/api/v1/*` se conserva como **alias de compatibilidad**: responde igual que `/api/v2/*` y agrega los encabezados `Deprecation`, `Sunset` y `Link` con la ruta sucesora. No recibe funciones nuevas.
- El frontend, el contrato OpenAPI, las colecciones Postman, el README, los tutoriales y las pruebas usan `/api/v2`.
- El estado anterior queda preservado en la etiqueta de git `v1-final`.

## Capabilities

### New Capabilities

- `api-versionada`: versión oficial de la API en `/api/v2` y comportamiento de `/api/v1` como alias obsoleto.

### Modified Capabilities

- `screener-v2`: el requisito de enrutamiento dual pasa de «v1 legacy» a «v1 alias obsoleto con encabezados de obsolescencia».
- `inicio-sesion`: el prefijo predeterminado de la API pasa a `/api/v2`.
- `coberturas-cotizaciones-reales`: los requisitos citan las rutas oficiales en `/api/v2`; su comportamiento no cambia.

## Impact

- Código: `src/api/v1/**` → `src/api/v2/**`, `src/app.js`, `src/index.js`, `src/config/config.js`.
- Cliente: `client/src/components/Dashboard.jsx` y servicios que llaman a `/api/v1`.
- Contrato y documentación: `spec/openspec.yaml`, colecciones Postman, README, tutoriales, `.env.example`.
- Pruebas: importaciones y URLs de `test/`.
- Despliegue: no exige desplegar backend y frontend a la vez, porque `/api/v1` sigue respondiendo.
