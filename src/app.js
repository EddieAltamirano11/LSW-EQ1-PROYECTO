import express from 'express';
import morgan from 'morgan';
import cors from 'cors';
import yaml from 'yamljs';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { apiReference } from '@scalar/express-api-reference';

import config from './config/config.js';
import { getMongoStatus } from './config/mongo.config.js';
import { getSupabaseStatus } from './config/supabase.config.js';
import routerAPIv2 from './api/v2/routes/index.js';
import aliasV1, { PREFIJO_V1, PREFIJO_V2, encabezadosObsolescenciaV1 } from './api/v1/index.js';
import { strategyScreenerRoutes } from './api/v2/routes/strategyScreener.routes.js';
import loginRoutes from './web/login.routes.js';
import { authMiddleware } from './middlewares/auth.middleware.js';
import { databaseContextMiddleware } from './middlewares/databaseContext.middleware.js';
import { brokerContextMiddleware } from './middlewares/brokerContext.middleware.js';
import { errorHandler } from './middlewares/errorHandler.middleware.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('port', config.PORT);

// Middlewares estándar
app.use(cors({ origin: '*' }));
app.use(morgan('dev'));
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: false }));
// /api/v1 es un alias obsoleto de /api/v2: sus respuestas, incluidos los errores, anuncian la ruta sucesora.
app.use(PREFIJO_V1, encabezadosObsolescenciaV1);

// Pantalla pública de acceso de demostración y cliente React SPA
app.use(loginRoutes);

const clientDistPath = path.join(__dirname, '../client/dist');
if (fs.existsSync(clientDistPath)) {
  app.use('/dashboard', express.static(clientDistPath));
  app.get('/dashboard*', (req, res) => {
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

app.use(authMiddleware);
// El análisis conserva el cuerpo original y usa proveedores de datos independientes del broker y la base.
app.use('/api/v2/strategy-screener', strategyScreenerRoutes());
// Inyección de contexto de persistencia y broker para las rutas existentes
app.use(databaseContextMiddleware);
app.use(brokerContextMiddleware);
// Carga y publicación dinámica del contrato OpenSpec
const specPath = path.join(__dirname, '../spec/openspec.yaml');

// Endpoint 2: Especificación OpenAPI / OpenSpec en JSON crudo (v1 y v2)
const handleSpecJson = (req, res) => {
  try {
    const dynamicSpec = yaml.load(specPath);
    res.status(200).json(dynamicSpec);
  } catch (err) {
    res.status(500).json({ error: 'Error cargando la especificación OpenSpec', details: err.message });
  }
};
// Contrato y visor en la versión oficial (v2) y en el alias v1; ambos publican el mismo contrato v2.
for (const prefijo of new Set([config.API_URL, PREFIJO_V2, PREFIJO_V1])) {
  app.get(`${prefijo}/spec.json`, handleSpecJson);
  app.use(
    `${prefijo}/docs`,
    apiReference({
      spec: { url: `${PREFIJO_V2}/spec.json` },
      theme: 'purple',
      pageTitle: 'API REST Coberturas Financieras v2 — OpenSpec',
    })
  );
}

// Endpoint Raíz Institucional / Health Check Global (Render & Browsers)
app.get('/', (req, res) => {
  res.status(200).json({
    status: 'ONLINE',
    project: 'Infraestructura RESTful API para Coberturas Cuantitativas de Opciones',
    course: 'Laboratorio de Servicios Web — IT Tepic',
    team: 'Equipo 1 - Los Eddies',
    apiRoot: config.API_URL,
    documentation: `${config.API_URL}/docs`,
    openSpecJson: `${config.API_URL}/spec.json`,
    health: `${config.API_URL}/health`,
    databases: {
      mongodb: getMongoStatus(),
      supabase: getSupabaseStatus(),
    },
    brokers: ['ALPACA', 'WEBULL', 'INTERACTIVE_BROKERS'],
  });
});

// API v2 (oficial) y su alias obsoleto v1. El descriptor de la API lo atiende el router v2 en GET /api/v2.
const routerV2 = routerAPIv2(app);
aliasV1(app, routerV2);
// API_URL configurable (por ejemplo en pruebas): si no es /api/v2 ni /api/v1, la API también responde ahí.
if (![PREFIJO_V2, PREFIJO_V1].includes(config.API_URL)) app.use(config.API_URL, routerV2);

// Middleware centralizado de errores
app.use(errorHandler);

export default app;
