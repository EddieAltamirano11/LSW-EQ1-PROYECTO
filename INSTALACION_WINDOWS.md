# Instalar y ejecutar el proyecto de coberturas en Windows

**Laboratorio de Servicios Web · Equipo 1.** Esta guía parte de un Windows 10 u 11 recién instalado. Al terminar escribirás `npm run dev` en la carpeta del proyecto, la terminal mostrará el enlace de la aplicación y, al abrirlo, la PWA funcionará con tus propias cuentas de práctica en **Alpaca, Webull e Interactive Brokers**, guardando datos en **MongoDB Atlas** y en **Supabase**.

Todo se ejecuta en tu computadora: el navegador, Vite (frontend), Express (backend), los puentes de Python y Trader Workstation (TWS). No necesitas Render, Cloudflare ni el servidor VPS del equipo. Sí necesitas internet, porque los brokers y las dos bases de datos son servicios en la nube.

---

## 1. Lista de lo que necesitas

### 1.1 Programas que se instalan en Windows

| Programa | Para qué lo usa el proyecto | Paso |
|---|---|---|
| **Git** | Descargar el repositorio | 2 |
| **Node.js 22 LTS** (incluye npm) | Ejecutar Express y Vite, e instalar las dependencias de `package.json` y `client/package.json` | 2 |
| **Python 3.11** | Ejecutar los puentes de Webull (`webull-openapi-python-sdk`) e IBKR (`ib_insync`) de `requirements.txt` | 2 |
| **Navegador** (Chrome o Edge) | Abrir la PWA y los paneles web de Alpaca, Webull, Atlas y Supabase | — |
| **Webull Desktop** | Observar la cuenta paperTrade y contrastarla con la PWA (el backend no lo necesita para funcionar) | 6 |
| **Trader Workstation (TWS)** | Puerta de acceso a IBKR: el puente de Python se conecta a TWS abierta en esta computadora | 7 |

Las dependencias de Node y Python **no** se instalan una por una: `npm ci` y `pip install -r requirements.txt` instalan todo lo declarado en el proyecto (paso 9).

### 1.2 Cuentas y servicios en la nube (todos gratuitos)

| Servicio | Qué necesitas de él | Paso |
|---|---|---|
| **MongoDB Atlas** | Un clúster gratuito M0, un usuario de base de datos, tu IP autorizada y la cadena de conexión | 3 |
| **Supabase** | Un proyecto, su URL y su clave publishable (o anon) | 4 |
| **Alpaca** | Cuenta Paper Trading y su par de claves API | 5 |
| **Webull** | Cuenta de Webull, acceso a OpenAPI en sandbox (paperTrade), App Key, App Secret y número de cuenta de sandbox | 6 |
| **Interactive Brokers** | Cuenta con acceso a Paper Trading: usuario paper y número de cuenta (empieza con `DU`) | 7 |
| **SEC EDGAR** | No requiere cuenta: solo tu nombre y correo, que la SEC exige en cada consulta | 8 |
| **Google AI Studio** (opcional) | Una clave de Gemini para el panel de análisis con IA | 8 |

> Alpaca y Webull son necesarios aunque solo vayas a operar con otro broker: el screener y las coberturas obtienen de **Alpaca** el calendario, las velas y la lista de contratos de opciones, y de **Webull** las cotizaciones de esas opciones.

### 1.3 Datos que vas a reunir para el archivo `.env`

Anótalos en un lugar privado conforme avances. En el paso 9 los copiarás al archivo `.env` del proyecto.

| Variable | De dónde sale |
|---|---|
| `MONGODB_URI` | Atlas → **Connect → Drivers** (paso 3) |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Supabase → **Project Settings** (paso 4) |
| `ALPACA_API_KEY_ID`, `ALPACA_API_SECRET_KEY` | Alpaca → cuenta Paper → **API Keys** (paso 5) |
| `WEBULL_APP_KEY`, `WEBULL_APP_SECRET`, `WEBULL_ACCOUNT_ID` | Webull **Developer Console** en paperTrade (paso 6) |
| `IBKR_ACCOUNT_ID` | Número de la cuenta paper de IBKR (paso 7) |
| `SEC_EDGAR_USER_AGENT` | Tu nombre y correo (paso 8) |
| `GEMINI_API_KEY` (opcional) | Google AI Studio (paso 8) |
| `JWT_SECRET` | Lo generas tú con un comando (paso 9) |

### 1.4 Atajo

> **Si ya tienes instalados los programas de la tabla 1.1, creadas las cuentas de la tabla 1.2 y a la mano los datos de la tabla 1.3, salta directamente al [paso 9](#9-descargar-y-configurar-el-proyecto-punto-de-salto).** Ahí solo descargarás el proyecto, pegarás tus credenciales, prepararás las tablas de Supabase y ejecutarás `npm run dev`.

---

## 2. Instalar Git, Node.js 22 y Python 3.11

1. Abre **PowerShell** (botón Inicio → escribe `PowerShell` → Windows PowerShell). Windows 10 actualizado y Windows 11 incluyen `winget`. Instala Git y Python:

```powershell
winget install -e --id Git.Git
winget install -e --id Python.Python.3.11
```

   Si `winget` no existe, descarga los instaladores: [Git para Windows](https://git-scm.com/downloads/win) y [Python 3.11](https://www.python.org/downloads/windows/) (en el instalador de Python marca **Add python.exe to PATH**).

2. Descarga **Node.js 22 LTS** desde [nodejs.org/en/download](https://nodejs.org/en/download): elige la versión 22 (LTS), **Windows Installer (.msi)** y la arquitectura de tu equipo. Ejecuta el instalador con las opciones predeterminadas.

3. **Cierra PowerShell y ábrelo de nuevo** para que reconozca los programas. Permite que PowerShell ejecute los scripts de npm (en un Windows nuevo están bloqueados y `npm` respondería *running scripts is disabled*). Este cambio solo afecta a tu usuario:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

   Responde `S` (o `Y`) si lo pregunta.

4. Comprueba las versiones. Node debe empezar con `v22` y Python con `3.11`:

```powershell
git --version
node --version
npm --version
py -3.11 --version
```

---

## 3. MongoDB Atlas · crear el clúster y la cadena de conexión

1. Entra a [cloud.mongodb.com](https://cloud.mongodb.com/) y crea una cuenta (puedes usar Google). Si te pide un cuestionario inicial, contéstalo libremente.
2. Crea un clúster gratuito: **Create → M0 (Free)**. Elige el proveedor y la región que prefieras (por ejemplo AWS, `us-east-1`), deja el nombre `Cluster0` y pulsa **Create Deployment**.
3. Atlas abre el asistente **Connect to Cluster0**. En **Create a database user** escribe un usuario (por ejemplo `lsw_local`) y una contraseña **sin caracteres especiales** como `@ : / ? # %` (si los usas, tendrás que codificarlos en la URL). Pulsa **Create Database User**.
4. En el menú izquierdo abre **Security → Network Access → Add IP Address** y elige **Add Current IP Address**. Para un laboratorio en el que tu IP cambia a menudo puedes elegir **Allow Access from Anywhere** (`0.0.0.0/0`). Confirma y espera a que el estado diga **Active**.
5. Vuelve a **Database → Clusters → Connect → Drivers**. Elige **Node.js** y copia la cadena que empieza con `mongodb+srv://`. Sustituye `<db_password>` por la contraseña del usuario del punto 3. Esa cadena es tu `MONGODB_URI`.

No tienes que crear la base ni las colecciones: el backend usa la base `fintech_hedging_db` y crea las colecciones (`underlyings`, `hedging_strategies`, `bitacora_procesos`, `collares_programados`) con la primera escritura.

---

## 4. Supabase · crear el proyecto

1. Entra a [supabase.com/dashboard](https://supabase.com/dashboard) y crea una cuenta (puedes usar GitHub).
2. Pulsa **New project**. Elige tu organización, escribe un nombre (por ejemplo `lsw-equipo1-local`), genera una contraseña de base de datos (guárdala, aunque el proyecto no la usa) y una región cercana (por ejemplo *East US*). Pulsa **Create new project** y espera a que termine de aprovisionarse (1–2 minutos).
3. Abre **Project Settings** (engrane) → **Data API** y copia la **Project URL** (`https://xxxx.supabase.co`). Es tu `SUPABASE_URL`.
4. En **Project Settings → API Keys** copia la **Publishable key** (`sb_publishable_...`). Si tu proyecto muestra la pestaña de claves heredadas, la clave **anon public** también sirve. Es tu `SUPABASE_ANON_KEY`. No uses la clave *secret* ni la *service_role*.

Las tablas se crean en el paso 9.4 con un solo script.

---

## 5. Alpaca · cuenta paper y claves API

1. Abre el [dashboard de Alpaca](https://app.alpaca.markets/) y crea tu cuenta. Confirma tu correo (**Verify your email → Confirm Email**) y vuelve a iniciar sesión.
2. En el selector de cuenta de la parte superior elige tu cuenta **Paper**. Alpaca la crea con fondos simulados.
3. En la página principal de esa cuenta busca la tarjeta **API Keys** (columna derecha). Comprueba que el endpoint mostrado sea `https://paper-api.alpaca.markets` y pulsa **Generate New Keys**. Copia el **Key ID** y el **Secret Key**: el secreto se muestra una sola vez. [Ubicación de las claves](https://docs.alpaca.markets/us/docs/getting-started-with-alpaca-market-data)
4. En la configuración de esa misma cuenta **Paper** (sección **Configure** / **Options Trading**), verifica que el comercio de opciones (**Options Trading**, nivel 2 o superior para compra de Put y venta de Call cubierto) esté habilitado; sin ese permiso las acciones funcionarán, pero las coberturas con opciones serán rechazadas.
5. Deja abierta la vista de la cuenta (efectivo y poder de compra) para compararla con la PWA en el paso 11.

Las claves de Alpaca son distintas por entorno: si después ves un error de autenticación, revisa que las generaste estando en la cuenta **Paper**.

---

## 6. Webull · Desktop, paperTrade y claves de OpenAPI en sandbox

### 6.1 Instalar Webull Desktop (para observar la cuenta)

1. Descarga [Webull Desktop para Windows](https://www.webull.com/help/faq/623-How-do-I-download-the-Webull-desktop-APP), ejecuta el instalador y abre la aplicación desde Inicio.
2. Inicia sesión con tu cuenta de Webull (créala si no tienes). Completa la verificación que te pida el broker. El proyecto está configurado para la región de Estados Unidos (`us`).
3. En la barra lateral entra a **paperTrade**. Comprueba que el encabezado diga **Paper Trade** y localiza efectivo, posiciones y el tipo de cuenta (Cash o Margin). [Recorrido de Desktop](https://www.webull.com/help/faq/11069)

> Si Webull no te deja entrar desde México, completa la verificación del dispositivo con la misma cuenta. Ten en cuenta que Webull EE. UU. puede restringir el acceso mediante VPN. [Condiciones de acceso](https://www.webull.com/help/faq/10863-Trading-Abroad)

### 6.2 Obtener App Key, App Secret y número de cuenta de sandbox

La selección de paperTrade en Desktop no basta: **las claves se generan para el entorno que esté seleccionado en la consola de desarrolladores**.

1. En el navegador inicia sesión en la web de Webull con la misma cuenta. Abre tu avatar → **Developer Console** (en algunas versiones, **Developer Tool**).
2. En la esquina superior izquierda de la consola cambia a **paperTrade** y confirma. Abre **Access Credentials** (o **API Keys**) y solicita el acceso de OpenAPI para PaperTrade. Espera a que aparezca como aprobado.
3. Pulsa **Register an API Application**, ponle un nombre como `LSW Local`, conserva los permisos de datos de mercado y trading, y envía el registro.
4. En la fila de la aplicación pulsa **Generate Key**. Si Webull pide un código SMS y tu *trading password*, introdúcelos. Copia **App Key** y **App Secret** antes de cerrar el cuadro: se muestran una sola vez y generar otro secreto invalida el anterior.
5. En el entorno paperTrade abre el avatar → **My Account** y copia el número o ID de tu cuenta de sandbox. Es tu `WEBULL_ACCOUNT_ID`. [Guía oficial con capturas](https://developer.webull.com/apis/docs/authentication/IndividualApplicationAPI/)

---

## 7. Interactive Brokers · cuenta paper, TWS y API local

### 7.1 Cuenta paper

1. Si no tienes cuenta en IBKR, créala en [interactivebrokers.com](https://www.interactivebrokers.com/) (la prueba gratuita incluye una cuenta de Paper Trading sin depositar fondos).
2. Entra a **Client Portal → Settings → Account Configuration → Paper Trading Account**. Anota el **número de cuenta paper** (empieza con `DU`) y, si IBKR te asignó uno, el **usuario paper**. [Configuración de la cuenta paper](https://www.ibkrguides.com/clientportal/papertradingaccount.htm)

### 7.2 Instalar TWS e iniciar en modo Paper

1. Descarga [Trader Workstation para Windows](https://www.interactivebrokers.com/en/trading/tws.php) (versión *Latest* o *Stable*), ejecuta el instalador y abre **Trader Workstation** desde Inicio.
2. **Antes de pulsar Log In**, selecciona **Paper Trading** en la ventana de acceso. Escribe tus credenciales y pulsa **Paper Log In**. Acepta los avisos iniciales y espera a que cargue el área de trabajo. Debe verse el indicador **SIMULATED TRADING**.

### 7.3 Activar la API de TWS

En TWS abre **File → Global Configuration** (o **Edit → Global Configuration**) → **API → Settings** y aplica:

| Opción | Valor | Por qué |
|---|---|---|
| **Enable ActiveX and Socket Clients** | Activada | Permite la conexión del puente de Python |
| **Socket port** | `7497` | Puerto de TWS en Paper; debe coincidir con `IBKR_TWS_PORT` |
| **Allow connections from localhost only** | Activada | El puente corre en esta misma computadora |
| **Read-Only API** | **Desactivada** | Con esta opción activada TWS rechaza cualquier orden enviada desde la PWA |

En **API → Precautions** activa **Bypass Order Precautions for API Orders** para que TWS no detenga las órdenes de prueba con avisos de precaución.

Pulsa **Apply** y **OK**. Comprueba el puerto en PowerShell; debe decir `TcpTestSucceeded : True`:

```powershell
Test-NetConnection 127.0.0.1 -Port 7497
```

**Deja TWS abierta en Paper** mientras uses el proyecto. TWS se reinicia una vez al día; si se cierra, vuelve a entrar en Paper. Cuando el backend se conecte por primera vez, TWS puede pedirte aceptar la conexión entrante: acéptala. [Configuración de TWS para la API](https://www.interactivebrokers.com/campus/trading-lessons/installing-configuring-tws-for-the-api/)

> **Datos de mercado de IBKR.** Una cuenta paper sin suscripción de datos en tiempo real recibe datos **diferidos** (TWS muestra los avisos 354, 10167 o 2186). En horario regular (lunes a viernes, 9:30–16:00 hora de Nueva York) TWS entrega bid y ask diferidos y las coberturas funcionan. Fuera de ese horario TWS no entrega bid ni ask: la aplicación no envía órdenes sin una cotización observada y ofrece **programar el Auto-Collar para la próxima sesión**.

---

## 8. SEC EDGAR y (opcional) Gemini

1. **SEC EDGAR.** El Core 002 (fundamental) consulta los estados financieros públicos de la SEC, que exige identificar a quien consulta. Prepara un texto con tu nombre y un correo real, por ejemplo `Nombre Apellido nombre@correo.com`. Es tu `SEC_EDGAR_USER_AGENT`.
2. **Gemini (opcional).** Para el panel de análisis con IA del screener, entra a [aistudio.google.com](https://aistudio.google.com/) → **Get API key → Create API key**. Es tu `GEMINI_API_KEY`. Sin esta clave todo lo demás funciona y solo ese panel muestra que la IA no está configurada.

---

## 9. Descargar y configurar el proyecto (punto de salto)

Si llegaste desde el atajo del paso 1.4, comprueba primero en PowerShell que `node --version` sea `v22` o superior, confirma `python --version` (o `py -3.11 --version`) y ejecuta una vez el `Set-ExecutionPolicy` del paso 2.3.

### 9.1 Obtener el proyecto e instalar las dependencias

**Si recibiste el archivo `LSW-EQ1-PROYECTO.zip`:**

1. Haz clic derecho sobre el ZIP → **Extraer todo…** y extráelo en una ruta corta, por ejemplo `C:\`. Evita carpetas muy profundas como Descargas dentro de OneDrive: `node_modules` crea rutas largas.
2. El ZIP ya trae una carpeta `LSW-EQ1-PROYECTO`; si el asistente crea otra con el mismo nombre, entra hasta la que contiene `package.json`, `client`, `scripts` y `requirements.txt`. En el ejemplo queda en `C:\LSW-EQ1-PROYECTO`.
3. Abre PowerShell en esa carpeta e instala las dependencias:

```powershell
Set-Location C:\LSW-EQ1-PROYECTO
npm ci
npm --prefix client ci
```

**Si prefieres clonarlo de GitHub:**

```powershell
Set-Location $env:USERPROFILE
git clone https://github.com/EddieAltamirano11/LSW-EQ1-PROYECTO.git
Set-Location .\LSW-EQ1-PROYECTO
npm ci
npm --prefix client ci
```

Todos los comandos siguientes se ejecutan en esa misma carpeta.

### 9.2 Entorno de Python de los puentes

Desde la misma carpeta:

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe scripts\webull_desktop_bridge.py --help
.\.venv\Scripts\python.exe scripts\ibkr_desktop_bridge.py --help
```

> Si llegaste desde el atajo con otro Python ya instalado (por ejemplo Python 3.12) y `py -3.11` indica que no está instalado, crea el entorno virtual usando `python -m venv .venv` en lugar de `py -3.11 -m venv .venv`.

Los dos últimos comandos deben listar operaciones como `account` y `positions`. El backend encuentra automáticamente `.venv\Scripts\python.exe`; no hace falta activar el entorno.

### 9.3 Archivo `.env` con tus credenciales

1. Crea el archivo a partir de la plantilla y genera tu secreto de sesión:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
notepad .env
```

   *(Si ya tenías un `.env` previo en esta carpeta, compáralo con `.env.example` o respáldalo y vuelve a copiar `.env.example` encima para no omitir variables nuevas como `SEC_EDGAR_USER_AGENT`, `WEBULL_ENDPOINT`, `IBKR_TWS_HOST`, `IBKR_TWS_PORT` o `GEMINI_API_KEY`).*

2. En el Bloc de notas sustituye cada valor entre `<ángulos>` con los datos de la tabla 1.3. Pega el resultado del comando `node -e` en `JWT_SECRET`. Deja como están `PORT=3050`, `HOST=localhost`, `API_URL=/api/v2`, `NODE_ENV=development`, `DEFAULT_BROKER=ALPACA`, `ALPACA_BASE_URL=https://paper-api.alpaca.markets`, `ALPACA_DATA_URL=https://data.alpaca.markets/v2`, `WEBULL_REGION_ID=us`, `WEBULL_ENDPOINT=api.sandbox.webull.com`, `IBKR_TWS_HOST=127.0.0.1` e `IBKR_TWS_PORT=7497`. Guarda el archivo.

El resultado debe parecerse a esto (con tus valores):

```dotenv
PORT=3050
HOST=localhost
API_URL=/api/v2
NODE_ENV=development
JWT_SECRET=4f1c...e9
MONGODB_URI=mongodb+srv://lsw_local:TuClave123@cluster0.abcde.mongodb.net/?retryWrites=true&w=majority
MONGODB_DB_NAME=fintech_hedging_db
SUPABASE_URL=https://abcdefghijkl.supabase.co
SUPABASE_ANON_KEY=sb_publishable_...
DEFAULT_BROKER=ALPACA
ALPACA_API_KEY_ID=PK...
ALPACA_API_SECRET_KEY=...
ALPACA_BASE_URL=https://paper-api.alpaca.markets
ALPACA_DATA_URL=https://data.alpaca.markets/v2
WEBULL_APP_KEY=...
WEBULL_APP_SECRET=...
WEBULL_REGION_ID=us
WEBULL_ENDPOINT=api.sandbox.webull.com
WEBULL_ACCOUNT_ID=...
IBKR_TWS_HOST=127.0.0.1
IBKR_TWS_PORT=7497
IBKR_ACCOUNT_ID=DU1234567
IBKR_CLIENT_ID=25
SEC_EDGAR_USER_AGENT=Nombre Apellido nombre@correo.com
AI_PROVIDER=gemini
GEMINI_API_KEY=
GEMINI_AI_MODEL=gemini-3.1-flash-lite
```

> **Importante:** no dejes vacías `IBKR_TWS_HOST`, `IBKR_TWS_PORT`, `IBKR_ACCOUNT_ID`, `WEBULL_ENDPOINT` ni `WEBULL_ACCOUNT_ID`. El código conserva valores por defecto del equipo y, sin tus datos locales, intentaría conectarse al servidor TWS remoto y a la cuenta del equipo en lugar de los tuyos.

### 9.4 Crear las tablas de Supabase

1. En el proyecto abre `scripts\supabase_esquema_completo.sql` (puedes usar `notepad scripts\supabase_esquema_completo.sql`) y copia todo su contenido.
2. En Supabase abre **SQL Editor → New query**, pega el script y pulsa **Run**.
3. El resultado final debe mostrar **tres filas**: `tbl_bitacora_procesos`, `tbl_hedging_strategies` y `tbl_underlyings`, con sus columnas. El script se puede volver a ejecutar sin perder datos.

El script crea las tablas de subyacentes, coberturas (con broker y estado `PARTIALLY_EXECUTED`) y bitácora, y concede a la clave publishable/anon los permisos que usa el backend.

### 9.5 Antes de arrancar

- TWS abierta en **Paper** y con la API configurada (paso 7.3).
- Tu IP autorizada en Atlas (**Network Access** en estado *Active*). Si cambiaste de red, vuelve a autorizarla.

---

## 10. Ejecutar el proyecto

Desde la carpeta del proyecto:

```powershell
npm run dev
```

El comando arranca el backend (Express en el puerto 3050) y el frontend (Vite en el 5173) en la misma ventana. Las líneas del backend empiezan con `[API]` y las del frontend con `[WEB]`. Espera a ver:

- `[API] [MongoDB] Conectado exitosamente (Atlas Cloud)`
- `[API] [Supabase Cloud] Conectado exitosamente`
- `➜  Abre la aplicación en http://localhost:5173/`

Abre ese enlace (Ctrl + clic). Para detener todo, pulsa **Ctrl + C** en la ventana de PowerShell.

En la pantalla de acceso:

1. Usuario y contraseña: deja los de demostración (`demo.trader` / `demo1234`) o escribe otros. La PWA usa una sesión propia de demostración, independiente de las cuentas de los brokers.
2. **Ajustes de Servidor Backend** debe mostrar `http://localhost:3050`. Si usaste la aplicación antes en este navegador, puede conservar la URL de Render guardada en `localStorage`; despliega **Ajustes de Servidor Backend** y pulsa **Local (3050)**.
3. Elige la base (**MongoDB** o **Supabase**) y el broker (**IBKR**, **Alpaca** o **Webull**) y pulsa **Acceder al Dashboard Cuantitativo**. Puedes cambiar ambos después desde el panel **Conexión & Persistencia** del Dashboard o desde **Portafolio**.

La sesión dura 24 horas; al vencer, la aplicación vuelve al inicio de sesión con un aviso.

---

## 11. Verificar que todo funciona

### 11.1 Los tres brokers

1. Abre **Portafolio**. Con **Alpaca** seleccionado deben aparecer efectivo, valor de cuenta, Buying Power y posiciones. Compáralos con el dashboard de Alpaca.
2. Cambia el broker a **Webull** y compara con Webull Desktop en paperTrade. Una lista de posiciones vacía es válida si la cuenta no tiene instrumentos.
3. Cambia a **IBKR** con TWS abierta. Los datos deben coincidir con la ventana de cuenta de TWS.

Si alguno falla, el mensaje en la tarjeta indica qué broker y qué lectura; consulta la tabla del paso 12.

### 11.2 Dashboard, ranking y coberturas

1. En **Dashboard**, el panel central muestra inicialmente **Ranking Cuantitativo no Evaluado**. Selecciona las fuentes deseadas en **Cores & Fuentes Cuantitativas** (izquierda) y pulsa **Evaluar Cores Cuantitativos** para generar el ranking. Después, pulsa el ícono de ojo de un core para ver sus resultados, gráficas y cómo se calcula.
2. En la boleta de la derecha revisa la vista previa del **Auto-Collar** y del **Protective Put**: muestran contratos reales y primas observadas, sin enviar órdenes.
3. Para enviar órdenes de prueba (cuentas paper), hazlo **en horario regular de mercado**. Fuera de horario Webull rechaza las órdenes, Alpaca no informa ask para compras a mercado e IBKR no entrega bid/ask; en ese caso usa **Programar para la próxima sesión** (Webull e IBKR). Ten en cuenta que la cola de programación guarda las solicitudes en MongoDB (`collares_programados`), por lo que requiere MongoDB Atlas conectado incluso si elegiste Supabase en la sesión.

### 11.3 Gestión: CRUD en las dos bases y bitácora

1. Abre **Gestión → Subyacentes** con **MongoDB** seleccionado. Crea un ticker de prueba (por ejemplo `QAT401`, empresa `Práctica local`, precio `100`), edítalo y elimínalo.
2. Abre **Gestión → Bitácora** y comprueba los procesos `AddOne`, `UpdateOne`, `DeleteOne` y `GetAll`.
3. Cambia a **Supabase** y repite con `QAT402`. En Supabase → **Table Editor** puedes ver el registro en `tbl_underlyings` y la operación en `tbl_bitacora_procesos`. En Atlas → **Browse Collections** verás la base `fintech_hedging_db` con los registros de MongoDB.

### 11.4 Screener de 3 modos

En **Gestión → Screener 3 modos** ejecuta **Libre**, después **Por estrategia** (por ejemplo Protective Put) y **Por empresa** (por ejemplo `MSFT`). Cada resultado muestra puntaje, nivel, evidencia y, si una empresa queda excluida, el motivo.

### 11.5 Pruebas automatizadas (opcional)

Detén `npm run dev` con Ctrl + C y ejecuta:

```powershell
npm test
npm --prefix client test
npm --prefix client run build
```

---

## 12. Diagnóstico

| Qué observas | Qué revisar |
|---|---|
| `npm` responde *running scripts is disabled* | Ejecuta el `Set-ExecutionPolicy` del paso 2.3 y abre otra ventana de PowerShell. |
| `npm run dev` dice que falta `node_modules`, `client/node_modules` o `.env` | Ejecuta los comandos del paso 9.1 o crea el `.env` del paso 9.3. |
| `[MongoDB] Atlas no respondió` | Tu IP no está autorizada en **Network Access**, la contraseña de `MONGODB_URI` es incorrecta o tiene caracteres especiales sin codificar. |
| `[Supabase] ... no estan configuradas` o errores *permission denied* | Revisa `SUPABASE_URL` y `SUPABASE_ANON_KEY` y vuelve a ejecutar `scripts\supabase_esquema_completo.sql`. |
| La PWA abre pero no inicia sesión | En **Ajustes de Servidor Backend** debe estar `http://localhost:3050` (pulsa **Local (3050)** si quedó guardada la URL de Render) y la ventana de `npm run dev` debe seguir abierta. |
| El Dashboard muestra «Ranking Cuantitativo no Evaluado» | Pulsa **Evaluar Cores Cuantitativos** en el panel **Cores & Fuentes Cuantitativas** de la izquierda. |
| Portafolio responde 401 | La sesión venció: vuelve a iniciar sesión. |
| Alpaca rechaza la autenticación | Las claves no son de la cuenta **Paper** o `ALPACA_BASE_URL` no es `https://paper-api.alpaca.markets`. Tras editar `.env`, detén y vuelve a ejecutar `npm run dev`. |
| Alpaca rechaza órdenes de opciones | Revisa en tu cuenta **Paper** de Alpaca que **Options Trading** (nivel para Put largo y Call cubierto) esté habilitado. |
| Webull dice que la cuenta no figura en el listado | Las claves no son de **paperTrade** en Developer Console, o `WEBULL_ACCOUNT_ID` no corresponde a esa cuenta de sandbox. |
| El puente de Python no arranca | Repite el paso 9.2 (si usas Python 3.12+, crea el entorno con `python -m venv .venv`). Si usas otro Python, indica su ruta en `PYTHON_BIN` dentro de `.env`. |
| «La cola de programación requiere conexión a MongoDB» | La programación de Auto-Collars guarda en MongoDB aunque trabajes con Supabase; revisa tu `MONGODB_URI` e IP en Atlas. |
| IBKR responde 503 | TWS no está abierta en Paper, el puerto no es 7497, la API no está habilitada o `IBKR_ACCOUNT_ID` no es la cuenta abierta. Revisa también que no haya otra conexión usando el mismo `IBKR_CLIENT_ID`. |
| IBKR rechaza las órdenes | Desactiva **Read-Only API** (paso 7.3). |
| «Mercado cerrado: IBKR no entrega bid/ask…» | Es el comportamiento esperado fuera de 9:30–16:00 ET. Opera en horario regular o programa el Auto-Collar. |
| Webull responde `NON_TRADING_HOURS` | Webull no acepta órdenes fuera de horario. Usa **Programar para la próxima sesión**. |
| El Core 002 aparece sin datos | `SEC_EDGAR_USER_AGENT` está vacío o no incluye un correo. |
| El panel de IA indica que no está configurado | Falta `GEMINI_API_KEY` (opcional). |
| El puerto 3050 o 5173 está ocupado | Cierra la otra ventana donde corre el proyecto. Si Vite toma otro puerto, usa el enlace que imprime. |
