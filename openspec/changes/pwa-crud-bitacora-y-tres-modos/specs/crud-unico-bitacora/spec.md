# CRUD único y bitácora de procesos

## ADDED Requirements

### Requirement: Resolver el CRUD por parámetros

La API SHALL exponer `/api/v2/crud` y resolver la operación con `entity` (`subyacentes`, `coberturas`, `patas`, `bitacora`) y `ProcessType` (`GetAll`, `GetOne`, `AddOne`, `AddMany`, `UpdateOne`, `DeleteOne`, `DeleteMany`). `DBServer` (`MongoDB`|`Supabase`) SHALL elegir la base; sin él SHALL usarse la del token. La petición SHALL requerir sesión.

#### Scenario: Alta en Supabase
- **WHEN** se envía `POST /api/v2/crud?entity=subyacentes&ProcessType=AddOne&DBServer=Supabase` con symbol, companyName y spotPrice
- **THEN** responde 201 con la bitácora y el registro creado en `data[0].dataRes`

#### Scenario: Proceso no admitido
- **WHEN** se pide `DeleteMany` para `subyacentes` o una escritura por GET
- **THEN** responde 405 indicando los procesos admitidos

### Requirement: Registrar cada proceso en la bitácora

Cada ejecución SHALL producir una bitácora con proceso, entidad, base, usuario, resultado, estado HTTP, mensajes para el usuario y para el desarrollador, conteos y duración, y SHALL persistirse en la base activa salvo la consulta de la propia bitácora.

#### Scenario: Error de validación registrado
- **WHEN** un alta llega sin campos obligatorios
- **THEN** responde 400 con `success: false` y `messageUSR`, y la bitácora queda guardada con `FAIL`
