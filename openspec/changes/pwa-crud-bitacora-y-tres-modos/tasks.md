# Tareas

## 1. Backend

- [x] 1.1 Bitácora `BITACORA/DATA/AddMSG/OK/FAIL` y almacén MongoDB/Supabase con arreglo en memoria. Evidencia: `test/crud.bitacora.test.js`.
- [x] 1.2 Catálogo `Map` de procesos y endpoint único `/api/v2/crud`. Evidencia: `test/crud.bitacora.test.js` (200/201/400/401/404/405).
- [x] 1.3 Migración `scripts/migrate_bitacora_supabase.sql`.
- [x] 1.4 Catálogo de estrategias, adaptador Protective Put y modos FREE/BY_TICKER. Evidencia: `test/screener.modos.test.js`; la suite previa sigue en verde.

## 2. Frontend

- [x] 2.1 `gestionReducer` + `GestionProvider` + `useGestion`. Evidencia: `gestionReducer.spec.js`.
- [x] 2.2 Cliente `crudApi.js`. Evidencia: `crudApi.spec.js`.
- [x] 2.3 Vista Gestión con TabPages, tablas, modales, patas, bitácora y notificaciones. Evidencia: `VistaGestion.spec.jsx` y `vite build`.
- [x] 2.4 Panel del screener de 3 modos.

## 3. Verificación y documentación

- [x] 3.1 `npm test` y `npm --prefix client test` en verde.
- [x] 3.2 Ejecutar la migración en Supabase y verificar la bitácora con la base real. Evidencia: `GetAll` de subyacentes con `DBServer=Supabase` respondió `bitacoraPersisted: true` y la consulta `entity=bitacora` devolvió la entrada (2026-12-02).
- [x] 3.3 Agregar los ejemplos del CRUD único a las colecciones Postman y a `spec/openspec.yaml`.
