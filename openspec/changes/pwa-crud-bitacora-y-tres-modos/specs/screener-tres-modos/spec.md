# Screener de 3 modos

## ADDED Requirements

### Requirement: Modos de selección estrategia↔empresa

`POST /api/v2/strategy-screener/run` SHALL aceptar `mode` `FREE`, `BY_STRATEGY` (requiere `strategy`) y `BY_TICKER` (requiere `ticker`). FREE y BY_TICKER SHALL devolver `results` con `{ ticker, strategy, score, nivel, confluence, metrics, evidence, warnings }` y FREE SHALL agrupar `rankings` por estrategia. `BY_STRATEGY` + `COLLAR_SPREAD` SHALL conservar el contrato anterior.

#### Scenario: Modo libre
- **WHEN** se ejecuta FREE con cores válidos
- **THEN** hay un ranking por cada estrategia del catálogo con pérdida máxima, ganancia máxima y breakeven

#### Scenario: Empresa vetada
- **WHEN** se ejecuta BY_TICKER para una empresa MARGINAL
- **THEN** `results` está vacío y la empresa aparece en `excluded` con `VIABILITY_VETO`

#### Scenario: Una estrategia fija conserva los mejores candidatos de Libre
- **WHEN** coinciden el corte, universo, cores, horizonte y límite de ambos modos
- **THEN** BY_STRATEGY devuelve los mismos tickers en el orden del ranking de esa estrategia en FREE, aplicando el límite después de ordenar por puntaje adaptado
