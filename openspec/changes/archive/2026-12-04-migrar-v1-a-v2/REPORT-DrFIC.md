# REPORT-DrFIC — `migrar-v1-a-v2`

## Resumen ejecutivo

Toda la API vive ahora en `src/api/v2`. `/api/v2` es la versión oficial (docs, contrato, health y descriptor) y `/api/v1` responde como **alias obsoleto** de la misma implementación, con los encabezados `Deprecation`, `Sunset` (30 de junio de 2027) y `Link` hacia la ruta sucesora. El cliente, el contrato OpenAPI (versión 2.0.0), las colecciones Postman, el README, los tutoriales y los scripts de prueba usan `/api/v2`. El estado anterior se conserva en la etiqueta local `v1-final`.

## Atribución: trabajo de IA y trabajo manual

| Parte | Quién |
|---|---|
| Decisión de mantener v1 como alias obsoleto (opción recomendada) | Usuario |
| Propuesta, diseño, specs, implementación, pruebas y este reporte | IA (Claude) |
| Revisión del código y despliegue | Pendiente del equipo |

## Diagrama C4 (nivel de componentes)

```mermaid
flowchart LR
  PWA["PWA React<br/>/api/v2/*"] --> APP
  Externo["Clientes antiguos<br/>Postman, URLs v1"] --> V1
  subgraph APP["Express (src/app.js)"]
    V1["src/api/v1/index.js<br/>encabezados Deprecation · Sunset · Link"] --> R2
    R2["src/api/v2/routes<br/>crearRouterV2()"] --> C["controllers"] --> S["services"] --> REPO["repositories / models"]
  end
  REPO --> DB[("MongoDB Atlas · Supabase")]
  S --> BR["Puentes Webull / IBKR · Alpaca"]
```

## Lógica integrada

- `src/api/v2/routes/index.js` exporta `crearRouterV2()`; `app.js` monta ese mismo router en `/api/v2` y en `/api/v1` (y en `API_URL` si es otro prefijo, como en las pruebas).
- `encabezadosObsolescenciaV1` se registra antes de la autenticación, para que también los errores de v1 anuncien la ruta sucesora.
- Las subcarpetas conservan su profundidad, por lo que las importaciones relativas entre archivos movidos no cambiaron; solo se corrigieron las 15 que cruzaban de v2 a v1, `app.js`, `index.js` y las pruebas.
- Se retiró del descriptor raíz el enlace a `/preflight/readiness`, que no existía.

## Registro de tareas

| Tarea | Evidencia |
|---|---|
| 1.1 Etiqueta `v1-final` | `git tag --list v1-final` → sobre `697cc87` |
| 2.1 Mover código a v2 | 44 renombres en git; `grep "v1/" src/api/v2` solo encuentra URLs externas |
| 2.2 Router reutilizable y alias v1 | `test/apiVersionada.test.js` (3 pruebas) |
| 2.3 `API_URL=/api/v2` | Servidor real: `/api/v2/docs` y `/api/v2/spec.json` → 200 |
| 2.4 Pruebas | `npm test`: 167 aprobadas, 1 omitida (cola Mongo sin base local), 0 fallidas |
| 3.1 Cliente | 0 referencias a `/api/v1` en `client/src`; Vitest 97/97; build correcto |
| 4.1 Contrato | `servers`: local y Render en `/api/v2`; versión 2.0.0 |
| 4.2 Documentación | Postman (2 colecciones + TADEO_CORE), README, tutoriales, `openspec/config.yaml`, `docs/`, `flujoApi/`, scripts: 0 referencias vigentes |
| 5.1 Verificación | Ver abajo |

## Verificación

- **Suites:** `npm test` 167/168 (1 omitida), puentes Python OK, Vitest 97/97, build, `npm run test:api-quality` → `RESULTADO PASS: 166 pruebas aprobadas, 0 fallidas`.
- **Servidor real con curl (2026-12-04):** `GET /api/v2`, `/health`, `/docs`, `/spec.json`, `/auth/session`, `/underlyings`, `/hedging`, `/broker/account` (Alpaca), `/broker/positions` (Webull), `/broker/quote/AAPL`, `/market/scanner/top-collars`, `/hedging/ibkr/programados`, `/crud` y `POST /hedging/auto-collar` (vista previa) → 200.
- **Alias:** `GET /api/v1/broker/account` → 200 con `Deprecation: @1796342400`, `Sunset: Wed, 30 Jun 2027 23:59:59 GMT` y `Link: </api/v2/broker/account>; rel="successor-version"`; `/api/v1/docs` → 200.
- **IBKR:** `/broker/account` respondió 503 porque TWS en la VPS no atendía la API en ese momento (el puente de Python, sin pasar por Node, tampoco conectó). No depende de esta migración.

## Riesgos de integración por etapa

| Etapa | Riesgo | Mitigación |
|---|---|---|
| Despliegue | Frontend y backend se despliegan por separado | `/api/v1` sigue respondiendo; el orden de despliegue no rompe nada |
| Clientes externos | Postman viejo o URLs v1 | Siguen funcionando y reciben los encabezados de obsolescencia |
| `.env` existentes | `API_URL=/api/v1` en instalaciones previas | El servidor publica docs y contrato también en `/api/v1`; se recomienda cambiar a `/api/v2` |
| Retiro de v1 | Fecha `Sunset` 2027-06-30 | Un change posterior puede responder 410 en v1 |

## Pendientes, sin marcar como hechos

- Publicar la etiqueta: `git push origin v1-final` (solo con instrucción del usuario).
- Revisión humana; commit y despliegue con instrucción explícita.
