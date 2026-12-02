# PWA con CRUD, bitácora de procesos y screener de 3 modos

## Why

La T4-Actividad 3 pide que la PWA opere los CRUD de sus procesos sobre las APIs en la nube, con un backend que use el menor número de endpoints, registre una bitácora de procesos y gestione errores y notificaciones. La guía académica (Objetivo 4, §4.3) pide además el screener de 3 modos de selección estrategia↔empresa en una sola página. Hasta ahora la PWA solo creaba coberturas desde la terminal de órdenes, el screener solo aceptaba `BY_STRATEGY` + `COLLAR_SPREAD` y no existía bitácora.

## What Changes

- Microservicio CRUD único `POST|GET /api/v2/crud?entity=&ProcessType=&DBServer=&LoggedUser=` para subyacentes, coberturas, patas (subdocumento `legs`) y consulta de la bitácora. Reutiliza los servicios v1; no los duplica.
- Bitácora de procesos (`BITACORA`, `DATA`, `AddMSG`, `OK`, `FAIL`) persistida en la base activa: colección MongoDB `bitacora_procesos` o tabla Supabase `tbl_bitacora_procesos`, con un arreglo en memoria de las últimas 200 entradas.
- Screener `POST /api/v2/strategy-screener/run` con `mode: FREE | BY_STRATEGY | BY_TICKER`, catálogo de estrategias (Collar Spread y Protective Put) con un adaptador por estrategia, score adaptado y nivel ALTA/MEDIA/BAJA.
- Vista React «Gestión» (`#/gestion`) con TabPages, tablas, formularios modales, modal de patas, notificaciones y estado con Context + useReducer.

## Capabilities

### New Capabilities

- `crud-unico-bitacora` — endpoint único por parámetros y bitácora de procesos en las dos bases.
- `screener-tres-modos` — modos Libre, Por estrategia y Por empresa sobre el mismo pipeline.
- `gestion-pwa` — vista de gestión con los CRUD, el screener de 3 modos y la bitácora.

### Modified Capabilities

- `strategy-screener-api` — admite los 3 modos; `BY_STRATEGY` + `COLLAR_SPREAD` conserva su contrato.

## Impact

- API: rutas nuevas bajo `/api/v2/crud`; las rutas REST v1/v2 existentes no cambian.
- Supabase: requiere ejecutar `scripts/migrate_bitacora_supabase.sql`.
- Cliente: nueva pestaña; Dashboard y Portafolio no cambian.
- Evidencia: implementación asistida por IA (Claude Code) revisada por el equipo; las pruebas automatizadas registran el comportamiento verificado.
