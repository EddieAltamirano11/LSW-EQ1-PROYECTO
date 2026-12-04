# Diseño: migrar toda la API de v1 a v2

## Context

`src/api/v2/routes/index.js` monta en `/api/v2` los routers de v1 y agrega escáner, screener y CRUD. `src/app.js` monta además `src/api/v1/routes/index.js` en `config.API_URL` (`/api/v1`). Las carpetas `src/api/v1/*` y `src/api/v2/*` tienen la misma profundidad respecto a `src/config` y `src/middlewares`, y el único archivo con el mismo nombre en ambas es `routes/index.js`.

## Goals / Non-Goals

**Goals:** un solo código en `src/api/v2`; `/api/v1` como alias obsoleto; cliente, contrato y documentación en v2; historial de git conservado.

**Non-Goals:** cambiar el comportamiento de cualquier endpoint, renombrar recursos, retirar `/api/v1` (eso será un change posterior cuando se cumpla `Sunset`).

## Decisions

1. **Mover con `git mv`, no copiar.** Conserva el historial de cada archivo y evita dos implementaciones que se desincronizan (ambas compartirían bases y la cola de programación). La alternativa de copia congelada se descartó por duplicar ~5,400 líneas.
2. **Mismas subcarpetas.** `controllers`, `models`, `repositories`, `routes`, `services` y `validators` se mueven tal cual; las importaciones relativas entre ellas y hacia `src/config`/`src/middlewares` no cambian de profundidad. Solo se corrigen las importaciones que cruzaban de v2 a v1 y las de `app.js`, `index.js` y las pruebas.
3. **Un router v2 reutilizable.** `src/api/v2/routes/index.js` exporta una función que construye el router. `app.js` lo monta en `/api/v2` y, mediante `src/api/v1/index.js`, también en `/api/v1` precedido de un middleware que agrega `Deprecation: @<epoch>` (RFC 9745), `Sunset` (RFC 8594, 30 de junio de 2027) y `Link` a la ruta sucesora. El router v1 anterior se retira.
4. **`API_URL` pasa a `/api/v2`.** La documentación, el contrato y el descriptor raíz usan la versión oficial. `/api/v1/docs` y `/api/v1/spec.json` siguen respondiendo como alias.
5. **Etiqueta `v1-final`** sobre el último commit antes de la migración, como registro de la app original.

## Risks / Trade-offs

- **Clientes externos (Postman, profesor, frontend desplegado)** que usan v1: siguen funcionando por el alias; ven los encabezados de obsolescencia.
- **Importaciones olvidadas**: las detectan las 164 pruebas de backend, el build del cliente y el arranque del servidor.
- **Rollback**: revertir el commit de la migración restaura la estructura anterior; la etiqueta `v1-final` marca el punto exacto.
