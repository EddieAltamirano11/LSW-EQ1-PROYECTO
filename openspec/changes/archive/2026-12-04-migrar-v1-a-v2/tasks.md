# Tasks

## 1. Preparación

- [x] 1.1 Revisar que el código de la API v1 quede disponible como referencia antes de moverlo. Verificar con `git status` antes de la migración.

## 2. Backend

- [x] 2.1 Mover con `git mv` `controllers`, `models`, `repositories`, `routes` (salvo `index.js`), `services` y `validators` de `src/api/v1` a `src/api/v2`, y corregir las importaciones que cruzaban de v2 a v1. Verificar con `grep -r "v1/" src/api/v2` sin resultados.
- [x] 2.2 Convertir `src/api/v2/routes/index.js` en un constructor de router, montarlo en `/api/v2` y crear `src/api/v1/index.js` como alias con los encabezados `Deprecation`, `Sunset` y `Link`. Verificar con una prueba que compare `/api/v1/health` y `/api/v2/health`.
- [x] 2.3 Cambiar `API_URL` a `/api/v2` en `src/config/config.js` y `.env.example`, y actualizar `src/app.js` y `src/index.js`. Verificar que el servidor arranca y responde `/api/v2/docs` y `/api/v2/spec.json`.
- [x] 2.4 Actualizar las importaciones y URLs de `test/`. Verificar con `npm test`.

## 3. Cliente

- [x] 3.1 Cambiar las llamadas de la PWA de `/api/v1` a `/api/v2`. Verificar con `grep -r "/api/v1" client/src` sin resultados, `npm --prefix client test` y `npm --prefix client run build`.

## 4. Contrato y documentación

- [x] 4.1 Declarar `/api/v2` como servidor en `spec/openspec.yaml`. Verificar con la carga del YAML.
- [x] 4.2 Actualizar a `/api/v2` las colecciones Postman, el README, los tutoriales y `openspec/config.yaml`. Verificar con `grep` sin referencias vigentes a `/api/v1`.

## 5. Verificación

- [x] 5.1 Recorrer con curl las rutas principales en v2 y comprobar el alias v1 con sus encabezados, y correr `npm run test:api-quality`. Crear `REPORT-DrFIC.md` y correr `openspec validate migrar-v1-a-v2 --strict`.
