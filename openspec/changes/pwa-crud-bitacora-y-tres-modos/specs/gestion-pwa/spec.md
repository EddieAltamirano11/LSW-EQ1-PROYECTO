# Vista Gestión de la PWA

## ADDED Requirements

### Requirement: TabPages de gestión

La PWA SHALL ofrecer la pestaña «Gestión» (`#/gestion`) con las sub-pestañas Screener 3 modos, Subyacentes, Coberturas y Bitácora, y un selector de base de datos que vacía y recarga las colecciones al cambiar.

#### Scenario: Consultar subyacentes
- **WHEN** la persona abre Subyacentes
- **THEN** la tabla se llena con `GetAll` del CRUD único en la base elegida

### Requirement: Formularios modales, confirmaciones y notificaciones

Las altas y ediciones SHALL hacerse en formularios modales con validación previa; las bajas SHALL pedir confirmación propia; el resultado SHALL notificarse con un aviso que, en error, permanece hasta cerrarse.

#### Scenario: Error de la API
- **WHEN** la API rechaza un alta duplicada
- **THEN** se muestra un aviso de error con el `messageUSR` de la bitácora
