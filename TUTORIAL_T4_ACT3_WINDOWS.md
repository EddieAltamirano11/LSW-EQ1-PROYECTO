# T4-Actividad 3 · Instalar y probar el proyecto de coberturas en Windows

**Laboratorio de Servicios Web · Equipo 1.** Al terminar podrás abrir la PWA en tu navegador, iniciar una sesión de la aplicación, consultar por separado tu cuenta de práctica en Alpaca, Webull e Interactive Brokers y demostrar un CRUD con bitácora. El navegador, Vite, Express, los puentes Python y Trader Workstation (TWS) se ejecutan en la misma computadora. Hace falta internet para autenticarte con los brokers y obtener sus datos.

## 1. Distinguir las tres conexiones antes de instalar

| Qué abrirás | Cómo se conecta el proyecto | Qué tienes que obtener |
|---|---|---|
| Dashboard de Alpaca, en el navegador | Express consulta por HTTPS la API de paper trading | Key ID y Secret Key del entorno Paper |
| Webull Desktop y la consola de desarrolladores de Webull | El puente Python firma peticiones HTTPS al sandbox de Webull. Desktop permite observar la cuenta de práctica | App Key, App Secret y número o ID de la cuenta del mismo sandbox |
| Trader Workstation de IBKR, instalada en esta computadora | El puente Python abre un socket local hacia la sesión de TWS. TWS debe permanecer abierta | Usuario con acceso a Paper, número de cuenta paper y puerto del socket |
| PWA del equipo, en el navegador | Vite sirve la interfaz y Express autentica la sesión del proyecto | Usuario de demostración de la PWA, base seleccionada y dirección de la API local |

La contraseña de TWS se introduce en TWS. Las claves de Alpaca y Webull se colocan en el archivo privado del backend. El formulario de la PWA utiliza su propia sesión. Esta distinción permite identificar qué acceso está fallando cuando una pantalla abre pero su tabla de posiciones muestra un error.

## 2. Preparar el código y las herramientas

Esta guía usa **Windows 11, PowerShell y aplicaciones nativas de Windows**. Ejecuta los bloques de PowerShell en Windows Terminal. Los bloques marcados SQL se pegan en Supabase Studio y el bloque JavaScript del paso 6.1 se pega en la consola de MongoDB.

### 2.1 Instalar las herramientas

1. Instala **Git for Windows** y **Node.js 22** (22.13 o posterior de esa rama) con npm. Elige los instaladores de Windows para la arquitectura de tu equipo y conserva la opción de añadir los ejecutables al PATH. [Git para Windows](https://git-scm.com/downloads/win) · [Descargas oficiales de Node.js](https://nodejs.org/en/download)
2. Instala **Python 3.11** con el lanzador `py`. Al terminar, cierra y vuelve a abrir PowerShell para que reconozca los programas. [Python en Windows](https://docs.python.org/3.11/using/windows.html)
3. Para MongoDB y Supabase locales, instala **Docker Desktop** con el motor WSL 2 y contenedores Linux. Si WSL aún no está instalado, abre PowerShell como administrador, ejecuta `wsl --install` y reinicia si Windows lo solicita. Si ya está instalado, comprueba `wsl --version` y actualiza con `wsl --update` si Docker lo solicita. Abre Docker Desktop desde Inicio y espera a que el motor esté listo. Express, Vite, Python, Webull Desktop y TWS se ejecutarán directamente en Windows. [Instalación de Docker Desktop para Windows](https://docs.docker.com/desktop/setup/install/windows-install/)
4. Vuelve a una ventana normal de PowerShell. Comprueba que Docker devuelve tanto **Client** como **Server** y que el lanzador encuentra Python 3.11.

```powershell
git --version
node --version
npm.cmd --version
py -3.11 --version
docker version
```

### 2.2 Descargar el proyecto y preparar Python

Si partes de cero, ejecuta el bloque completo. Si recibiste el repositorio del profesor o un ZIP, abre la carpeta extraída que contiene `package.json`, `client`, `scripts` y `requirements.txt`. Desde esa carpeta empieza en `npm.cmd ci`. Los comandos de las secciones posteriores suponen que estás en esa raíz, salvo cuando se indique otra carpeta.

```powershell
Set-Location $env:USERPROFILE
git clone https://github.com/EddieAltamirano11/LSW-EQ1-PROYECTO.git
Set-Location .\LSW-EQ1-PROYECTO
npm.cmd ci
npm.cmd --prefix client ci
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe scripts\webull_desktop_bridge.py --help
.\.venv\Scripts\python.exe scripts\ibkr_desktop_bridge.py --help
```

Los dos últimos comandos deben mostrar operaciones como `account` y `positions`. Llamar directamente al ejecutable del entorno permite usarlo desde PowerShell sin activar scripts.

### 2.3 Configurar Express

Desde la raíz, crea el archivo de configuración si aún falta. La segunda línea imprime una entrada `PYTHON_BIN=...` con la ruta real del intérprete de **tu** instalación. Cópiala y, en el Bloc de notas, añade o sustituye la entrada `PYTHON_BIN` en `.env`. Así ambos puentes usarán el Python donde instalaste sus dependencias.

```powershell
if (-not (Test-Path -LiteralPath .env)) { Copy-Item -LiteralPath .env.example -Destination .env }
'PYTHON_BIN="' + (Resolve-Path .\.venv\Scripts\python.exe).Path.Replace('\','/') + '"'
notepad.exe .env
```

Ajusta también las siguientes entradas en ese mismo archivo, conserva el resto de la plantilla y guarda los cambios:

```dotenv
HOST=127.0.0.1
PORT=3050
API_URL=/api/v1
NODE_ENV=development
DEFAULT_BROKER=ALPACA
```

Genera un secreto de sesión propio con `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` y copia el resultado a `JWT_SECRET` en el editor. Guarda las claves exclusivamente en el backend. Antes de compartir una captura del editor, cierra el archivo de credenciales.

## 3. Alpaca · iniciar sesión y obtener las claves paper

1. Abre el [dashboard de Alpaca](https://app.alpaca.markets/) e inicia sesión con tu cuenta. Si es tu primera práctica, completa el registro para paper trading, espera la pantalla **Verify your email** y abre el mensaje **Account Verification**. Pulsa **Confirm Email** y, cuando aparezca **Email verified!**, regresa con **Take me to login**. Entra al panel de Trading API con la cuenta que acabas de verificar.
2. Abre el selector de cuenta de la parte superior y elige tu cuenta **Paper**. Si necesitas crearla, busca la opción para abrir una nueva cuenta paper. Comprueba el nombre o número de la cuenta seleccionada antes de generar las claves.
3. Localiza **API Keys** en el dashboard de esa cuenta. Desplázate por la columna derecha hasta la tarjeta de claves y revisa el endpoint que muestra. Comprueba que el host sea `paper-api.alpaca.markets` y, si es la primera configuración, pulsa **Generate New Keys**. Guarda el identificador y el secreto que aparece al generarlo. Si el equipo ya usa esas claves, recupera el par autorizado antes de considerar una regeneración.
4. Edita estas cuatro entradas de `.env`. Sustituye los dos valores entre ángulos. El primer host se usa para la cuenta y las operaciones paper. El segundo proporciona datos de mercado.

```dotenv
ALPACA_API_KEY_ID=<Key ID de tu cuenta paper>
ALPACA_API_SECRET_KEY=<Secret Key del mismo par>
ALPACA_BASE_URL=https://paper-api.alpaca.markets
ALPACA_DATA_URL=https://data.alpaca.markets/v2
```

5. En el dashboard abre la vista de cuenta y localiza efectivo y poder de compra. Mantén esa pestaña disponible para contrastar las cantidades con **Portafolio** en el paso 8. Si la cuenta está recién creada, la lista de posiciones puede estar vacía. La consulta de cuenta debe devolver importes y moneda.

La tarjeta puede mostrar la URL terminada en `/v2`. Copia en `ALPACA_BASE_URL` solo el valor del bloque anterior porque el servicio añade `/v2/account` al consultar la cuenta.

Alpaca usa pares distintos por entorno. Ante un error de autenticación, revisa primero que la cuenta seleccionada al generar las claves sea la paper y que el host termine en `paper-api.alpaca.markets`. [Paper trading de Alpaca](https://docs.alpaca.markets/us/docs/paper-trading) · [Ubicación de API Keys](https://docs.alpaca.markets/us/docs/getting-started-with-alpaca-market-data)

## 4. Webull · instalar Desktop, entrar a paperTrade y registrar la aplicación

### 4.1 Instalar la aplicación que usará el alumno

1. En la web de Webull abre **Platforms → Desktop App**, selecciona **Windows** y descarga el instalador. [Descargar Webull Desktop](https://www.webull.com/help/faq/623-How-do-I-download-the-Webull-desktop-APP)
2. En el Explorador de archivos abre **Descargas**, ejecuta el instalador de Webull y completa el asistente. Busca **Webull Desktop** en Inicio para abrir la aplicación.
3. Abre **Webull Desktop**, selecciona el acceso de usuario e inicia sesión con tu cuenta de Webull. Completa la verificación que te muestre el propio broker. Si te ofrece elegir región, usa la que corresponda a tu cuenta. El proyecto del Equipo 1 está configurado para la región estadounidense (`us`).
4. En la barra lateral busca **paperTrade** o **Legacy paperTrade**. Si aparece el selector de experiencias, entra a la modalidad avanzada de paper trading. Comprueba que la vista de cuenta muestre el entorno de práctica y localiza el efectivo, las posiciones y el selector de cuenta. Anota qué tipo de cuenta estás viendo. Si aparece **Individual Margin**, tienes seleccionada una cuenta de margen. Verifica que el encabezado de la vista diga **Paper Trade** para confirmar que trabajas con fondos simulados. [Recorrido oficial de Desktop con las variantes de interfaz](https://www.webull.com/help/faq/11069)

**Si Webull Desktop no te deja iniciar sesión desde México.** Comprueba que usas la misma cuenta que en la consola y completa la verificación del dispositivo si aparece. Si el bloqueo persiste, la alternativa que indica el equipo para su práctica de *paper trading* es usar una VPN con salida en Estados Unidos y volver a intentar el inicio de sesión. Ten presente que Webull EE. UU. prohíbe acceder a la cuenta mediante una VPN y advierte que puede restringir el acceso. Cambiar `WEBULL_REGION_ID` solo afecta al puente Python. [Condiciones de acceso de Webull](https://www.webull.com/help/faq/10863-Trading-Abroad)

### 4.2 Crear la aplicación y las claves de sandbox

La selección de paperTrade en Desktop afecta a la vista del usuario. **Hay que seleccionar paperTrade una segunda vez en la consola de desarrolladores**, porque ahí se define el entorno de las credenciales que usará Express.

1. En el navegador inicia sesión en la web oficial de Webull con la misma identidad. Abre tu avatar y elige **Developer Console**. En algunas interfaces el acceso aparece como **Developer Tool**.
2. En la esquina superior izquierda de la consola cambia a **paperTrade** y confirma el cambio. Busca la etiqueta de PaperTrade antes de continuar. Abre **Access Credentials** o **API Keys**, según tu versión de la consola. Comprueba que el botón de solicitud mencione OpenAPI para PaperTrade.
3. Solicita el acceso de pruebas y espera a que la consola lo marque aprobado. Después selecciona **Register an API Application**. Usa un nombre reconocible como `LSW Equipo 1 Local`. Conserva los permisos de datos de mercado y trading que la consola ofrece para esta aplicación de sandbox y envía el registro.
4. En la fila de la aplicación selecciona **Generate Key**. Ten a mano el teléfono registrado. Si Webull solicita un código SMS y la **trading password**, introdúcelos en la consola para autorizar la generación. Para el archivo de configuración, copia **App Key** y **App Secret** antes de cerrar el cuadro. Webull indica que los muestra una vez. Generar un nuevo secreto invalida el anterior.
5. En el entorno paperTrade abre el avatar y **My Account**. Localiza la cuenta de sandbox que elegiste para esta práctica y toma su número o ID. Si tienes varias, comprueba el tipo de cuenta. El código del equipo pide al SDK el listado de cuentas, compara el valor configurado con `account_number` o `account_id` y usa el identificador interno de la coincidencia. Si se reiniciaron los fondos del sandbox, Webull puede haber reasignado los identificadores. [Solicitud individual, pestaña Sandbox y capturas de cada pantalla](https://developer.webull.com/apis/docs/authentication/IndividualApplicationAPI/) · [Preguntas sobre cuentas de prueba](https://developer.webull.com/apis/docs/faq/)
6. Guarda estas entradas en el mismo `.env` del backend. El SDK del puente recibe **el nombre del host** en `WEBULL_ENDPOINT`.

```dotenv
WEBULL_APP_KEY=<App Key de sandbox>
WEBULL_APP_SECRET=<App Secret de sandbox>
WEBULL_REGION_ID=us
WEBULL_ENDPOINT=api.sandbox.webull.com
WEBULL_ACCOUNT_ID=<número o ID de tu cuenta sandbox>
```

**Cómo comprobarlo.** En el paso 8, Webull debe devolver una cuenta confirmada. Compara los valores con la cuenta de práctica que seleccionaste. Si la consola autorizó la aplicación pero la API responde que la cuenta no figura en el listado, comprueba primero el entorno del par, el identificador y si estás viendo Cash o Margin. Para este broker el backend usa el SDK mediante HTTPS. La aplicación Desktop sirve para operar visualmente y contrastar lo que devuelve la API.

## 5. Interactive Brokers · instalar TWS y habilitar el socket local

### 5.1 Identificar la cuenta e iniciar TWS en Paper

1. Entra a **Client Portal** de Interactive Brokers. En el menú de usuario abre **Settings → Account Configuration → Paper Trading Account**. Identifica el número de cuenta paper y, si IBKR asignó credenciales separadas, su nombre de usuario. Si estás en una cuenta institucional o estudiantil, utiliza los datos paper que te haya asignado su administrador. La contraseña se usará en la ventana de inicio de IBKR. [Configuración de la cuenta paper](https://www.ibkrguides.com/clientportal/papertradingaccount.htm)
2. Descarga **Trader Workstation para Windows**. Ejecuta el instalador desde Descargas, completa el asistente y abre **Trader Workstation** desde Inicio. [Descargar TWS](https://www.interactivebrokers.com/en/trading/tws.php)
3. **Antes de pulsar Log In**, elige **Paper Trading** en la ventana de TWS. Busca el indicador **SIMULATED TRADING**, escribe tus credenciales y pulsa **Paper Log In**. A continuación, completa la autenticación y espera a que termine de cargar el área de trabajo.
4. En TWS abre la ventana de cuenta. Comprueba la indicación de sesión simulada y que el número coincide con el anotado en el portal. Ese **número**, distinto del nombre de usuario, se utilizará en `IBKR_ACCOUNT_ID`.

### 5.2 Configurar API → Settings dentro de la sesión paper

| Opción en TWS | Valor para esta práctica | Por qué importa |
|---|---|---|
| **Enable ActiveX and Socket Clients** | Activada | Habilita las conexiones del cliente Python |
| **Socket port** | `7497` | Debe coincidir exactamente con el puerto del backend |
| **Allow connections from localhost only**, si aparece | Activada | El cliente Python corre en esta computadora |
| **Read-Only API** | Activada para comprobar cuenta, posiciones y cotizaciones | Permite hacer la demostración de lectura. Si la práctica incluye enviar órdenes de prueba, esa fase requiere desactivarla dentro de la sesión paper |

1. En el diseño Mosaic de TWS, abre **File → Global Configuration**. En otros diseños puedes encontrar la configuración global en **Edit** o en el engrane. En el árbol izquierdo entra a **API → Settings**.
2. Aplica los valores de la tabla y confirma con **Apply / OK**. Si TWS solicita reiniciar, vuelve a entrar eligiendo **Paper Trading**. Los ajustes se guardan por sesión de usuario. [Configuración de TWS para la API](https://www.interactivebrokers.com/campus/trading-lessons/installing-configuring-tws-for-the-api/) · [Puertos y separación entre paper y live](https://www.interactivebrokers.com/support/faq/content/29950139)
3. Deja TWS abierta y conectada. En `.env` escribe explícitamente el host, puerto, cuenta y cliente. Esto evita que el puente use los valores heredados de su configuración predeterminada.

```dotenv
IBKR_TWS_HOST=127.0.0.1
IBKR_TWS_PORT=7497
IBKR_ACCOUNT_ID=<número de tu cuenta paper de IBKR>
IBKR_CLIENT_ID=25
```

4. En PowerShell ejecuta `Test-NetConnection 127.0.0.1 -Port 7497`. Busca **TcpTestSucceeded : True** antes de continuar. Si aparece False, vuelve a la configuración de la sesión paper y confirma el número de puerto.
5. Si TWS solicita aceptar una conexión API, verifica que proceda de tu propio cliente local. En el paso 8 se prueba la sesión completa: puerto abierto, conexión del puente, cuenta incluida en las cuentas administradas y lectura de saldo. El puerto por sí solo acredita únicamente que hay un servicio escuchando.

## 6. Preparar la persistencia y el escáner

### 6.1 Crear la base documental en MongoDB

Si ya tienes MongoDB en tu equipo, inicia su servicio. Si empiezas en una computadora con Docker, puedes crear una instancia de laboratorio con almacenamiento persistente. Ejecuta la primera línea una vez. En las sesiones posteriores usa `docker start lsw-mongo`. La segunda línea debe devolver `ok: 1`.

```powershell
docker run -d --name lsw-mongo -p 127.0.0.1:27017:27017 -v lsw-mongo-data:/data/db mongo:8
docker exec lsw-mongo mongosh --quiet --eval 'db.runCommand({ping:1})'
```

En el archivo `.env` de Express guarda estos dos valores:

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017/
MONGODB_DB_NAME=fintech_hedging_db
```

Abre la consola de MongoDB con `docker exec -it lsw-mongo mongosh fintech_hedging_db`. Si instalaste MongoDB directamente, usa `mongosh "mongodb://127.0.0.1:27017/fintech_hedging_db"`. Dentro de **mongosh**, pega el siguiente bloque. Al crear la primera colección, MongoDB materializa la base que seleccionaste. Puedes repetir el bloque en la misma base de práctica.

```javascript
for (const nombre of ["underlyings", "hedging_strategies", "bitacora_procesos"]) {
  if (!db.getCollectionNames().includes(nombre)) {
    db.createCollection(nombre);
  }
}
db.underlyings.createIndex({ symbol: 1 });
db.hedging_strategies.createIndex({ portfolioId: 1, status: 1 });
db.hedging_strategies.createIndex({ "underlying.symbol": 1 });
db.getName();
db.getCollectionNames();
```

La consola debe indicar `fintech_hedging_db` y mostrar las tres colecciones. Puedes dejarlas vacías. El backend define los campos y sus reglas en Mongoose:

| Colección | Estructura de los documentos que escribe la aplicación | Definición en el proyecto |
|---|---|---|
| `underlyings` | Identificador de texto, símbolo, empresa, precio y volatilidad. El símbolo se guarda en mayúsculas y el precio mínimo es 0.01. | `src/api/v1/models/Underlying.model.js` |
| `hedging_strategies` | Identificador de texto, portafolio, broker, tipo y estado. Cada cobertura incluye el subyacente en `underlying`, sus patas en `legs` y sus métricas en `financialMetrics`. | `src/api/v1/models/HedgingStrategy.model.js` |
| `bitacora_procesos` | Un registro por proceso con entidad, usuario, resultado, código de estado, tiempos y detalles de los pasos en `data`. | `src/api/v2/bitacora/bitacora.store.js` |

Para comprobar la primera **escritura**, completa el alta del paso 10 con **MongoDB** seleccionado. En la misma consola ejecuta `db.underlyings.findOne({ symbol: "TU_SIMBOLO" })` sustituyendo el símbolo por el que registraste. Después ejecuta `db.bitacora_procesos.find().sort({ startedAt: -1 }).limit(1)`. Debes reconocer tanto el activo como la operación de tu sesión. Sal con `exit`.

### 6.2 Iniciar Supabase local

Con Docker iniciado, abre una terminal en una carpeta de prácticas independiente. En el primer arranque se descargarán las imágenes. La red del ejemplo enlaza los puertos publicados a la interfaz local. Crea esa red y ejecuta `init` una sola vez. En los arranques siguientes entra a la misma carpeta y repite `start`.

```powershell
$carpetaBases = Join-Path $env:USERPROFILE 'lsw-bases-locales'
New-Item -ItemType Directory -Force -Path $carpetaBases | Out-Null
Set-Location -LiteralPath $carpetaBases
npm.cmd init -y
npm.cmd install --save-dev supabase
npx.cmd supabase init
docker network create -o com.docker.network.bridge.host_binding_ipv4=127.0.0.1 lsw-supabase-local
npx.cmd supabase start --network-id lsw-supabase-local
npx.cmd supabase status
```

   En el `.env` de **LSW-EQ1-PROYECTO** coloca la URL de API local que muestre la CLI en `SUPABASE_URL` (habitualmente `http://127.0.0.1:54321`). Pon la clave pública local de acceso de cliente en `SUPABASE_ANON_KEY`. Para la clave compatible `ANON_KEY` puedes consultar en privado `npx.cmd supabase status -o env`. Abre la URL de **Studio** que muestre la CLI, habitualmente `http://127.0.0.1:54323`. La URL de Studio sirve la interfaz de administración; la de API es la que consume Express. [Instalación local de Supabase](https://supabase.com/docs/guides/local-development) · [Parámetros que muestra la CLI](https://supabase.com/docs/reference/cli/introduction)

### 6.3 Crear el esquema relacional en Supabase

Al ejecutar `supabase start`, la instancia local ya dispone de una base PostgreSQL y del esquema `public`. La aplicación guarda sus tablas en ese esquema.

En Studio abre **SQL Editor → New query**. Copia y ejecuta el siguiente esquema base una vez en esa instancia vacía. Contiene las dos tablas que consumen los repositorios de la aplicación. El valor predeterminado de volatilidad permite registrar un subyacente a partir de su símbolo y precio cuando el backend crea una cobertura.

```sql
create table public.tbl_underlyings (
  id uuid primary key default gen_random_uuid(),
  symbol varchar(10) unique not null,
  company_name text not null,
  spot_price numeric not null check (spot_price > 0),
  volatility numeric not null default 0.2,
  created_at timestamptz not null default now()
);

create table public.tbl_hedging_strategies (
  id uuid primary key default gen_random_uuid(),
  portfolio_id uuid not null,
  underlying_id uuid not null references public.tbl_underlyings(id),
  strategy_type text not null,
  shares_count integer not null,
  legs_config jsonb not null default '[]'::jsonb,
  financial_metrics jsonb not null default '{}'::jsonb,
  status text not null default 'ACTIVE',
  created_at timestamptz not null default now()
);
```

   En el mismo SQL Editor ejecuta, en consultas separadas, el contenido de estos archivos de **LSW-EQ1-PROYECTO**, en orden:

   1. `scripts/migrate_add_broker_supabase.sql` incorpora la columna del broker.
   2. `scripts/migrate_add_partial_status_supabase.sql` contempla la ejecución parcial.
   3. `scripts/migrate_bitacora_supabase.sql` crea la tabla del historial y sus políticas de lectura e inserción.

   Para el laboratorio privado en localhost concede a la clave de cliente de este proyecto los permisos de las operaciones que vas a demostrar. Ejecuta esto sobre las tablas recién creadas:

```sql
grant usage on schema public to anon;
grant select, insert, update, delete on public.tbl_underlyings,
  public.tbl_hedging_strategies to anon;
grant select, insert on public.tbl_bitacora_procesos to anon;
```

   Para verificar la instalación, abre otra consulta. Debes obtener tres filas con los nombres de las tablas y sus columnas en orden:

```sql
select table_name, string_agg(column_name, ', ' order by ordinal_position) as columnas
from information_schema.columns
where table_schema = 'public'
  and table_name in ('tbl_underlyings', 'tbl_hedging_strategies', 'tbl_bitacora_procesos')
group by table_name
order by table_name;
```

   Comprueba que la tabla de coberturas contiene `underlying_id`, `broker`, `legs_config` y `financial_metrics`. La clave foránea `underlying_id` enlaza cada cobertura con el activo registrado en `tbl_underlyings`. Para comprobar la escritura desde Express, selecciona **Supabase** en la PWA, realiza el alta de un subyacente del paso 10 y actualiza **Table Editor**. Busca tu símbolo en `tbl_underlyings` y el registro de la operación en `tbl_bitacora_procesos`, ordenando por `started_at` descendente.

   Abre **Table Editor** y comprueba que están las tres tablas. Si reutilizas una base preparada por el equipo, conserva sus tablas y políticas y comprueba los permisos con el ciclo del paso 10.

### 6.4 Terminar la configuración

1. Configura `SEC_EDGAR_USER_AGENT` con nombre y correo de contacto válidos para las peticiones a la SEC. El ranking consulta fuentes adicionales a las de Portafolio, entre ellas cotizaciones, cadenas de opciones e información financiera. Los permisos de datos de mercado dependen de la cuenta. Si vas a demostrar el panel de análisis con IA, configura también el proveedor y su clave según `.env.example`.
2. Vuelve a la carpeta **LSW-EQ1-PROYECTO**. Guarda `.env` y reinicia Express cada vez que cambies una clave o destino. El login de la PWA puede completarse con una base seleccionada aun cuando esa base todavía no esté disponible. Una lectura y una escritura del paso 10 verifican la persistencia real.

## 7. Arrancar Express y Vite

Abre la carpeta del proyecto en el Explorador de archivos, escribe `powershell` en su barra de direcciones y pulsa Intro. Repite para abrir una segunda ventana en el mismo lugar. Usa la primera para Express y la segunda para Vite. Deja abiertas ambas ventanas, Docker Desktop y la sesión Paper de TWS.

**Terminal 1 · Backend**

```powershell
npm.cmd run dev
```

Espera a que complete las comprobaciones de bases de datos. En otra terminal puedes ejecutar `Invoke-RestMethod -Uri http://127.0.0.1:3050/api/v2/health`. El JSON debe incluir `status` con valor `UP`. Esa consulta prueba que Express atiende conexiones. Los brokers se prueban individualmente en el siguiente paso.

**Terminal 2 · Cliente React**

```powershell
npm.cmd --prefix client run dev -- --host 127.0.0.1
```

Abre la dirección **Local** impresa por Vite, normalmente `http://127.0.0.1:5173`. Si 5173 estaba ocupado, Vite indicará el puerto que tomó. Para el backend conserva `http://127.0.0.1:3050`. El puerto `7497` se usa únicamente entre el puente Python y TWS.

## 8. Verificar un broker a la vez

### Desde la PWA

1. En la pantalla de acceso abre la configuración del servidor y selecciona **Local (3050)**. Si tu equipo resuelve localhost a IPv6 y Express escucha solo en IPv4, escribe manualmente `http://127.0.0.1:3050`. Selecciona MongoDB o Supabase e inicia sesión con un usuario y contraseña de demostración de la aplicación.
2. Selecciona **ALPACA** en el control de broker y abre **Portafolio**. Revisa moneda, efectivo y poder de compra. Contrástalos con la cuenta paper del dashboard de Alpaca.
3. Cambia a **WEBULL**, abre o actualiza Portafolio y contrasta la cuenta con la de Webull paperTrade. Anota si hay posiciones. Una lista vacía es válida cuando la cuenta de práctica no tiene instrumentos.
4. Cambia a **IBKR** y repite la lectura con TWS visible. Si TWS muestra una confirmación local, atiéndela y vuelve a consultar. En este proyecto la etiqueta técnica `LIVE_TWS_SOCKET` significa que el puente leyó un socket conectado. La modalidad financiera se comprueba en la ventana **Paper Trading** y por el número de cuenta.
5. Recoge tres evidencias con el nombre del broker y la vista Portafolio. Oculta los identificadores de cuenta antes de compartirlas. Una captura del login de la PWA sola no acredita los tres accesos.

### Desde la terminal, para distinguir un error de la interfaz de uno del broker

Abre una tercera ventana de PowerShell. El primer comando de red inicia una sesión de demostración en la API local. El bloque siguiente usa ese token para consultar cuenta y posiciones en cada broker y muestra el código HTTP junto con el cuerpo de cada respuesta.

```powershell
$apiLocal = 'http://127.0.0.1:3050/api/v2'
$credenciales = @{ username = 'practica-local'; password = 'demo-local'; databaseTarget = 'mongodb' } | ConvertTo-Json
$sesion = Invoke-RestMethod -Method Post -Uri "$apiLocal/auth/login" -ContentType 'application/json' -Body $credenciales -ErrorAction Stop
foreach ($broker in 'ALPACA', 'WEBULL', 'IBKR') {
    $cabeceras = @{ Authorization = "Bearer $($sesion.token)"; 'x-broker-selection' = $broker }
    foreach ($recurso in 'account', 'positions') {
        try {
            $r = Invoke-WebRequest -UseBasicParsing -Uri "$apiLocal/broker/${recurso}?strict=true" -Headers $cabeceras -ErrorAction Stop
            "$broker $recurso HTTP $($r.StatusCode)"
            $r.Content
        } catch {
            "$broker $recurso - $($_.Exception.Message)"
            $_.ErrorDetails.Message
        }
    }
}
Remove-Variable sesion, cabeceras
```

Busca **HTTP 200** con `broker` y `account` en cada primera respuesta, y `broker` y `positions` en cada segunda. El backend puede devolver `null` para un dato individual que el proveedor no entregó. El parámetro `strict=true` activa la misma lectura confirmada que usa la pantalla. Haz primero estas seis consultas de lectura. Son suficientes para demostrar conexión y permiten distinguirla del permiso de operar o del acceso a cotizaciones.

## 9. Seguir la implementación desde React hasta el broker

1. Abre `client/src/components/VistaPortafolio.jsx` y busca `/broker/account?strict=true`. Observa que cuenta y posiciones se cargan por separado. Si el listado de posiciones falla, revisa su propia petición en **Herramientas del desarrollador → Red**.
2. En `src/api/v1/controllers/broker.controller.js`, sigue la rama de lectura estricta de `getAccount`. Comprueba la sesión y el encabezado `x-broker-selection`. Las rutas v2 reutilizan este controlador.
3. En `src/api/v1/services/portafolio.service.js`, sigue el proveedor elegido. Para Alpaca, el servidor usa la clave y el host paper. Para Webull o IBKR, delega en el puente Python. El servidor normaliza las respuestas a campos comunes para que React presente la misma tabla.
4. En `scripts/webull_desktop_bridge.py`, busca `resolve_account_id`. En `scripts/ibkr_desktop_bridge.py`, busca `managedAccounts` y la llamada `ib.connect`. Esto explica por qué una clave válida con un identificador equivocado, o un puerto accesible con otra cuenta abierta, pueden producir un error al consultar Portafolio.

## 10. Demostrar Gestión, CRUD y bitácora

1. Abre **Gestión → Subyacentes**, selecciona **MongoDB** y actualiza la tabla. Pulsa el botón de alta. Prueba guardar con el nombre vacío para observar la validación. Completa el formulario con un ticker de prueba único, por ejemplo `QAT401`, nombre `Práctica local` y precio de ejemplo `100`. Este registro sirve para la prueba de almacenamiento.
2. Guarda y comprueba que el registro aparece en la tabla. Edítalo, cambia el nombre a `Práctica local editada` y actualiza la lista. Así verificas una lectura posterior de la base además del cambio inmediato de React.
3. En **Bitácora**, revisa los procesos `AddOne`, `UpdateOne` y `GetAll`. En la pestaña **Red** del navegador, abre la respuesta de la escritura y comprueba `bitacoraPersisted: true`. Si es falso, la operación de datos pudo completarse aunque fallara el registro del historial.
4. Regresa a Subyacentes, elimina únicamente tu fila temporal y actualiza. Comprueba su desaparición y la entrada `DeleteOne` en la bitácora de la misma base.
5. Repite en **Supabase** con otro ticker, por ejemplo `QAT402`. Observa el selector de base antes de cada operación. Revisa los códigos HTTP en la pestaña **Red** del navegador. El resultado esperado es 201 para el alta y 200 para la actualización, la lectura y la baja. Si después consultas por el ID eliminado, debes obtener 404.
6. Para explicar el recorrido, abre `client/src/services/crudApi.js` y localiza `ejecutarProceso`. El cliente envía `entity`, `ProcessType` y `DBServer` a `/api/v2/crud`. En `src/api/v2/routes/crud.routes.js` observa la selección del manejador y el guardado de la bitácora. En React, `client/src/gestion/GestionContext.jsx` despacha la acción y `gestionReducer.js` actualiza el estado que vuelve a dibujar la tabla.

## 11. Ejecutar el screener y cerrar la práctica

1. En **Gestión → Screener**, elige **Libre**, activa los cores que vas a comparar y ejecuta la consulta. Conserva el horizonte y el límite. Identifica los puntajes que corresponden a Collar Spread y Protective Put.
2. Selecciona **Por estrategia**, elige **Protective Put** y repite la consulta con los mismos parámetros. Compara resultados del mismo corte de datos. El orden esperado es el del puntaje adaptado a esa estrategia.
3. Selecciona **Por empresa**, escribe un ticker como `MSFT` y revisa qué estrategias resultan elegibles, su nivel y sus métricas. Si la respuesta excluye a la empresa, consulta el motivo. La disponibilidad de fuentes, el corte y la viabilidad cambian el resultado. La demostración de estos modos consiste en consultar recomendaciones.
4. Desde la raíz, ejecuta las pruebas del backend y del cliente y compila la PWA. Registra la salida de tu propia instalación. Las pruebas automatizadas complementan las seis lecturas de cuenta y posiciones.

```powershell
$pruebas = @(Get-ChildItem -Path .\test\*.test.js -File | Select-Object -ExpandProperty FullName)
node --test @pruebas
npm.cmd --prefix client test
npm.cmd --prefix client run build
```

Al terminar tendrás evidencias de tres conexiones paper, de las operaciones CRUD en ambos motores y de los tres modos del screener. Para cerrar, sal de la PWA, detén Vite y Express con Ctrl+C en sus terminales y cierra la sesión de TWS.

## 12. Diagnóstico durante la instalación

| Qué observas | Qué comprobar y dónde |
|---|---|
| PowerShell indica que la ejecución de scripts está deshabilitada | Ejecuta `npm.cmd` y `npx.cmd` como en los ejemplos. Para Python usa directamente `.\.venv\Scripts\python.exe`. |
| Docker muestra Client pero falla la conexión al motor | Abre Docker Desktop, espera a que arranque y comprueba otra vez `docker version`. |
| El backend no encuentra el archivo de configuración | En el Explorador activa **Ver → Mostrar → Extensiones de nombre de archivo**. Comprueba que se llame `.env` y esté junto a `package.json`. |
| La PWA abre pero no inicia sesión | En Red revisa a qué host sale la petición de login. Prueba el health de 3050 y vuelve a seleccionar el servidor local en el formulario. |
| Portafolio devuelve 401 o 400 | Renueva la sesión de la PWA. En PowerShell comprueba el Bearer y que el encabezado incluya exactamente ALPACA, WEBULL o IBKR. |
| Alpaca rechaza la autenticación | Compara la cuenta paper del dashboard con el par guardado y el host de cuenta. Reinicia Express tras editar el archivo. |
| Webull informa que falta una cuenta o no entrega el listado | Verifica paperTrade en Developer Console, que las dos claves sean del mismo sandbox, el host sin prefijo HTTPS y el identificador de la cuenta. Si cambiaste las claves, vuelve a iniciar Express. |
| El puente Python no arranca | Desde la raíz ejecuta el comando de ayuda del paso 2 con el Python de la instalación. Comprueba que `PYTHON_BIN` apunte a ese ejecutable y que pip haya instalado las dependencias allí. |
| TWS muestra datos pero el puerto está cerrado | Comprueba que configuraste **la sesión paper actual**, activaste los clientes por socket y aplicaste el puerto 7497. Repite la prueba local del paso 5. |
| TWS escucha pero IBKR devuelve 503 | Confirma host, puerto, cuenta administrada y que otro cliente no esté usando el mismo client ID. Cierra la consulta concurrente o elige un ID libre y reinicia Express. Comprueba las solicitudes de autorización en TWS. |
| La cuenta funciona pero faltan precios, opciones o histórico | Revisa permisos de datos y fuente del broker. El historial del proyecto documenta que IBKR puede entregar datos diferidos o congelados y que algunos campos pueden faltar. Una lectura válida del saldo acredita una operación diferente a la lectura de mercado. |
| Supabase lista datos pero la bitácora no persiste | Revisa la tabla de bitácora, permisos de la clave configurada y la base seleccionada. Distingue el resultado del CRUD del indicador de persistencia del historial. |

**Para guardar en Evernote.** En la pantalla de importación elige Markdown, selecciona este archivo y abre la nota resultante. Muévela a la libreta oficial del equipo.
