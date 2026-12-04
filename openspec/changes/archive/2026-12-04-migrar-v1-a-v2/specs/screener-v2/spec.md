## MODIFIED Requirements

### Requirement: Enrutamiento Dual `/api/v2` y Retrocompatibilidad `/api/v1`

El servidor Express SHALL montar el enrutador principal en `/api/v2`, que es la versión oficial y la única con implementación propia. `/api/v1` SHALL conservarse como alias obsoleto del mismo enrutador: cada solicitud a `/api/v1` SHALL devolver el mismo resultado que su equivalente en `/api/v2` y SHALL incluir los encabezados `Deprecation`, `Sunset` y `Link` con `rel="successor-version"` hacia la ruta v2.

#### Scenario: Acceso simultáneo a v1 y v2
- **WHEN** un cliente invoca `POST /api/v1/quant/black-scholes` y otro cliente invoca `POST /api/v2/quant/black-scholes`
- **THEN** ambas peticiones devuelven código `200` con el mismo cálculo matemático exacto
- **AND** solo la respuesta de `/api/v1` incluye los encabezados `Deprecation`, `Sunset` y `Link`
