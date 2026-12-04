# api-versionada Specification

## Purpose
Definir que la API se publica oficialmente en `/api/v2` y que `/api/v1` solo permanece como alias de compatibilidad marcado como obsoleto.

## Requirements

### Requirement: La versión oficial de la API es v2

El servidor SHALL publicar todos los recursos de la API (autenticación, subyacentes, coberturas, estrategias, analítica, quant, broker, mercado, escáner, screener y CRUD) bajo `/api/v2`, junto con su documentación interactiva en `/api/v2/docs`, su contrato en `/api/v2/spec.json` y su estado en `/api/v2/health`. El contrato OpenAPI SHALL declarar `/api/v2` como servidor.

#### Scenario: Recurso consultado por v2

- **WHEN** un cliente autenticado consulta `GET /api/v2/underlyings`
- **THEN** recibe la misma respuesta que antes ofrecía `GET /api/v1/underlyings`, sin encabezados de obsolescencia

#### Scenario: Documentación de la versión oficial

- **WHEN** se consulta `GET /api/v2/spec.json`
- **THEN** el contrato declara `/api/v2` como URL de servidor

### Requirement: v1 es un alias obsoleto de v2

Toda ruta bajo `/api/v1` SHALL resolverse con la misma implementación que su equivalente en `/api/v2`, sin lógica propia. Cada respuesta de `/api/v1` SHALL incluir los encabezados `Deprecation`, `Sunset` y `Link` con `rel="successor-version"` apuntando a la ruta equivalente en `/api/v2`. Las capacidades nuevas SHALL publicarse solo en `/api/v2`.

#### Scenario: Cliente antiguo que usa v1

- **WHEN** un cliente consulta `GET /api/v1/health`
- **THEN** recibe `200` con el mismo cuerpo que `GET /api/v2/health`
- **AND** la respuesta incluye `Deprecation`, `Sunset` y `Link: </api/v2/health>; rel="successor-version"`

#### Scenario: Error en una ruta v1

- **WHEN** un cliente con un token inválido consulta `GET /api/v1/auth/session`
- **THEN** recibe el mismo código de error (401) que en `/api/v2/auth/session`, también con los encabezados de obsolescencia

### Requirement: El cliente web usa solo v2

La PWA SHALL dirigir todas sus llamadas a la API a rutas `/api/v2`.

#### Scenario: Llamadas del Dashboard

- **WHEN** el Dashboard consulta cuenta, posiciones, cotizaciones u órdenes, o emite un Protective Put
- **THEN** la petición va a `/api/v2/...`
