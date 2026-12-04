# API RESTful de Coberturas Financieras de Opciones (Protective Put & Collar Spread)

> **Materia:** Laboratorio de Servicios Web  
> **Institución:** Instituto Tecnológico de Tepic (TecNM IT Tepic)  
> **Equipo 1:** Los Eddies  
> **Tema 2 / Actividad 2:** Diseño e Implementación de Servicios Web RESTful con Persistencia Políglota e Integración Cuantitativa de Mercado.

---

## 👥 Integrantes del Equipo

1. **Altamirano Plantillas Eddie David** (23400498)
2. **Durán Ocampo Luis Carlos** (23400531)
3. **Díaz Rodríguez Fernando** (23400530)
4. **Espinosa Benitez Jesús** (23400536)
5. **Martínez Orozco Carlos** (23400577)
6. **Nuñez Carvajal José Tadeo** (23400585)
7. **Rendón Vázquez Karime Lizbeth** (23400608)

---

## 🏗️ Arquitectura y Tecnologías

- **Runtime:** Node.js (v20+ ESM - ECMAScript Modules)
- **Framework Web:** Express.js v4
- **Persistencia Políglota Dual:**
  - **NoSQL:** MongoDB Atlas con Mongoose ODM
  - **Relacional / JSONB:** Supabase Cloud con PostgreSQL
- **Broker Bursátil:** Alpaca Markets API (Paper Trading)
- **Documentación de API:** OpenSpec / OpenAPI 3.0.3 interactiva con Scalar
- **Manejo de Errores:** `@hapi/boom` con middleware centralizado

---

## 🚀 Instalación y Despliegue Local

La guía paso a paso desde un equipo nuevo (programas, MongoDB Atlas, Supabase, Alpaca, Webull y TWS) está en
[TUTORIAL_T4_ACT3_WINDOWS.md](TUTORIAL_T4_ACT3_WINDOWS.md) y [TUTORIAL_T4_ACT3_LINUX.md](TUTORIAL_T4_ACT3_LINUX.md).
Resumen:

1. **Clonar el repositorio:**
   ```bash
   git clone git@github.com:EddieAltamirano11/LSW-EQ1-PROYECTO.git
   cd LSW-EQ1-PROYECTO
   ```

2. **Instalar dependencias** (backend, cliente y puentes de Python):
   ```bash
   npm ci
   npm --prefix client ci
   python3.11 -m venv .venv && .venv/bin/python -m pip install -r requirements.txt
   ```

3. **Variables de entorno:**
   Copiar `.env.example` a `.env` y configurar las credenciales correspondientes. Crear las tablas de Supabase
   con `scripts/supabase_esquema_completo.sql` en el SQL Editor del proyecto.
   ```bash
   cp .env.example .env
   ```

4. **Iniciar en modo desarrollo** (Express en `:3050` y Vite en `:5173` con un solo comando; `npm run dev:api` arranca solo el backend):
   ```bash
   npm run dev
   ```

---

## 📚 Documentación Interactiva

- **Consola de Documentación Scalar:** `http://localhost:3050/api/v2/docs`
- **Especificación OpenAPI cruda:** `http://localhost:3050/api/v2/spec.json`
- **Descriptor del Servicio:** `http://localhost:3050/api/v2`

## Inicio de sesión de demostración

Con el servidor iniciado mediante `npm run dev` o `npm start`, abrir
`http://localhost:3050/login` (ajustar host y puerto si se configuraron otros).
Seleccionar **MongoDB** o **Supabase** en el switch, escribir un usuario y una
contraseña no vacíos y pulsar **Iniciar sesión**. MongoDB es la opción inicial.

Este acceso conserva el modo de demostración de la API: no valida cuentas reales
ni comprueba la disponibilidad de la base elegida. La pantalla utiliza el prefijo
`API_URL` configurado en el servidor; no requiere editar el JavaScript para cambiarlo.

Después del acceso, la pantalla confirma la sesión con el token recibido y muestra
el usuario y la **base seleccionada**. Para elegir otra base, pulsar
**Volver al inicio de sesión**, mover el switch y realizar un nuevo login.

El token permanece únicamente en memoria durante la visita. La contraseña se borra
al confirmar el acceso o al volver al formulario. Recargar la página descarta la
sesión de la pantalla y vuelve a mostrar los campos vacíos con MongoDB seleccionado.
Volver al formulario descarta el token local; no revoca el JWT emitido por la API.
Los errores permiten reintentar y cada solicitud tiene un límite de 15 segundos.

Para comprobar la pantalla y los contratos de sesión sin iniciar conexiones a bases
ni ejecutar operaciones con brokers:

```bash
node --test test/login.routes.test.js test/login.session.test.js
```

### Cambiar destinos en el panel React

Después de ingresar al cliente React, usa los selectores **Base de datos** y **Broker** que aparecen junto al control de órdenes. Cambiar el broker vuelve a escanear con los filtros actuales. La base elegida se usa para la persistencia de las próximas coberturas. El panel recuerda ambos destinos al recargar hasta que pulses **Salir**.

En la pantalla pública `/login`, usa **Volver al inicio de sesión** para elegir otra base e ingresar de nuevo.

### Ranking por cores en el cliente React

Configura `SEC_EDGAR_USER_AGENT` en el backend con el nombre y correo de contacto del equipo. El escáner usa las credenciales de Alpaca Market Data y Webull OpenAPI ya configuradas en el backend. Las cotizaciones de Webull se identifican con el retraso informado por el proveedor.

Para probar el panel localmente, ejecuta `npm run dev` (arranca la API y el cliente). Abre el enlace que imprime y elige **Local (3050)** en la configuración de acceso. En el dashboard selecciona las fuentes de análisis y pulsa **Consultar ranking por cores**. Los filtros Top y vencimiento se toman de los controles superiores. Al abrir un candidato se muestran los siete diagnósticos y la evidencia disponible.

La consulta de solo lectura usa `POST /api/v2/strategy-screener/run` con el token de la sesión. En Postman está en **Escáner por cores (API v2)** y usa las variables `baseUrlScreener` y `tokenScreener`.

### Core de IA para Collar Spread

El proveedor predeterminado es Gemini 3.1 Flash-Lite. Para probar con la cuota gratuita, crea una clave de un proyecto **Free Tier** en Google AI Studio, configúrala como `GEMINI_API_KEY` en el `.env` de la raíz y reinicia la API. [Claves de Gemini](https://aistudio.google.com/api-keys)

En **Cores & Fuentes Cuantitativas**, pulsa **Sugerir empresas** o selecciona una fila y pulsa **Analizar** con su ticker. El panel usa el horizonte y los cores seleccionados para mostrar motivos, riesgos y evidencia fechada. Cuando el modelo genera el análisis, su nombre aparece junto al corte. Si se agota la cuota de Gemini, el panel muestra el error.

Después de reunir los datos del escáner, el servidor espera hasta 60 segundos a Gemini para **Sugerir empresas**. Si Google responde con un `503`, el servidor puede reintentar una vez dentro de ese mismo plazo. Para analizar un ticker espera hasta 30 segundos.

Puedes elegir otro modelo de Gemini con salidas estructuradas mediante `GEMINI_AI_MODEL`. Para usar OpenAI, configura `AI_PROVIDER=openai` y `OPENAI_API_KEY`. Ese proveedor se cobra por uso y usa GPT-6 Luna de forma predeterminada.

La ruta autenticada `POST /api/v2/strategy-screener/ai-analysis` ofrece ambas consultas como solicitudes separadas en la carpeta de Postman **Escáner por cores (API v2)**.

## Instalar Los Eddies como aplicación web

Abre la URL HTTPS del cliente React en Cloudflare Pages o la ruta `/dashboard/` de una instancia de Express que sirva el build. El navegador también permite comprobar la instalación en `localhost`. Las consultas y las órdenes al broker requieren conexión. Si la aplicación instalada abre sin una sesión válida, inicia sesión desde su formulario habitual.

- **Chrome en escritorio.** Abre **Más → Enviar, guardar y compartir → Instalar página como aplicación** y confirma la instalación. [Ayuda de Chrome](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DDesktop&hl=es)
- **Edge en escritorio.** Abre **Configuración y más → Más herramientas → Aplicaciones → Instala este sitio como una aplicación** y confirma. [Soporte de Microsoft](https://support.microsoft.com/es-es/edge/install-manage-or-uninstall-apps-in-microsoft-edge)
- **Chrome en Android.** Abre **Más → Instalar y crear acceso directo → Instalar** y sigue las indicaciones. [Ayuda de Chrome para Android](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid&hl=es)
- **Safari en iPhone.** Abre **Compartir → Agregar a Inicio**, activa **Abrir como app web** si aparece la opción y toca **Agregar**. [Soporte de Apple](https://support.apple.com/es-mx/guide/iphone/iphea86e5236/ios)

Abre **Los Eddies** desde el icono que aparece en el dispositivo.

### Probar la instalación localmente

Desde la raíz del repositorio, compila el cliente y abre la vista previa:

```bash
npm --prefix client run build
npm --prefix client run preview
```

Abre `http://localhost:4173/` o la URL que imprima Vite. Para probar el mismo build servido por Express, abre `http://localhost:3050/dashboard/` con el servidor del proyecto en ejecución. La barra final forma parte de la URL de entrada.

Puedes comprobar que ambas entradas sirven el manifiesto como JSON:

```powershell
curl.exe -I http://localhost:4173/manifest.webmanifest
curl.exe -I http://localhost:3050/dashboard/manifest.webmanifest
```

## Mejora de Black-Scholes con OpenSpec

La validación de `POST /api/v2/quant/black-scholes` se desarrolla mediante el cambio
OpenSpec `validar-entrada-black-scholes`. La [evidencia SDD](docs/EVIDENCIA_SDD_BLACK_SCHOLES.md)
reúne los artefactos, la comparación antes/después, la atribución del trabajo
asistido por IA y los comandos de verificación. La optimización manual se registra
por separado cuando el equipo la realice y pueda acreditarla.

### Programar un autocollar Webull desde la PWA

En **Auto-Collar**, selecciona Webull y revisa el símbolo y los dos contratos de la vista previa. En **Programar para la próxima sesión de Webull** introduce el máximo total en USD para **100 acciones + una put − una call**, antes de comisiones. El botón programa los contratos para la siguiente apertura regular del calendario bursátil. El panel muestra la apertura en hora de Nueva York y permite cancelar mientras la solicitud siga pendiente o en validación. **Ejecutar ahora** sigue siendo una operación independiente.

La cola se guarda en la colección MongoDB `collares_programados`, incluso cuando la estrategia final se guarda en Supabase. Express debe estar activo durante la sesión y tener acceso a MongoDB, al calendario de Alpaca y a la cuenta configurada de Webull. Una instancia dormida procesa pendientes al despertar dentro de esa sesión. Al cierre las solicitudes pendientes vencen. El backend valida de nuevo contratos, precios, tenencia y poder de compra. Un cambio de condiciones deja la solicitud en **REVISAR**. Si se interrumpe un envío, **CONCILIAR** muestra las referencias Webull de ambas órdenes. Comprueba esas referencias en la cuenta antes de intervenir. **ACEPTADA** indica que el broker aceptó las órdenes; los llenados se consultan en su libro.

La API usa una sesión autenticada en `/api/v2/hedging/webull/programados`. GET lista las solicitudes del usuario para la base seleccionada. POST recibe `symbol`, `putContractSymbol`, `callContractSymbol`, `maxTotal` y un UUID en `requestId`. Reutiliza ese UUID si pierdes la respuesta. DELETE sobre `/api/v2/hedging/webull/programados/{id}` cancela una solicitud pendiente.

En IBKR, la consulta de cotización devuelve `marketDataType` y, cuando falta el ask, `quoteDiagnostic`. El puente intenta primero datos en vivo y después datos diferidos/congelados. Comprueba el diagnóstico y el permiso de datos en TWS si ambos intentos terminan sin oferta de venta.
