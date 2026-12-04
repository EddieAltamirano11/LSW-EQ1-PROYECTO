## MODIFIED Requirements

### Requirement: Login con el destino seleccionado

La pantalla SHALL consumir `POST <API_URL>/auth/login` en el mismo origen con un cuerpo JSON que contenga `username`, `password` y `databaseTarget`. El destino SHALL ser `mongodb` o `supabase` según la opción elegida. Las solicitudes SHALL respetar el prefijo de API configurado en el servidor y SHALL conservar el comportamiento de demostración existente.

#### Scenario: Ingresar con MongoDB
- **WHEN** se envían credenciales no vacías con MongoDB seleccionado
- **THEN** se solicita el login con `databaseTarget: "mongodb"` y no se exige que exista una cuenta almacenada

#### Scenario: Ingresar con Supabase
- **WHEN** se envían credenciales no vacías con Supabase seleccionado
- **THEN** se solicita el login con `databaseTarget: "supabase"` y no se exige que exista una cuenta almacenada

#### Scenario: Prefijo de API diferente
- **WHEN** el servidor utiliza un `API_URL` diferente de `/api/v2`
- **THEN** el formulario envía las solicitudes de autenticación a ese prefijo sin requerir cambios en los archivos del navegador
