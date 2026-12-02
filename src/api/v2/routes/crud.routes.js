import { Router } from 'express';
import boom from '@hapi/boom';
import { BITACORA, DATA, AddMSG, OK, FAIL } from '../bitacora/bitacora.js';
import { bitacoraStore } from '../bitacora/bitacora.store.js';
import { createCatalogo, resolverProceso, lista } from '../services/crud.service.js';

const SERVIDORES = { mongodb: 'mongodb', supabase: 'supabase' };
const LECTURAS = new Set(['GetAll', 'GetOne']);

// Endpoint único del CRUD: /api/v2/crud?entity=<entidad>&ProcessType=<proceso>&DBServer=<MongoDB|Supabase>&LoggedUser=<usuario>
// GET solo admite lecturas; POST admite cualquier proceso. El cuerpo lleva los datos a insertar o modificar.
export function crudRoutes({ catalogo = createCatalogo(), store = bitacoraStore } = {}) {
  const router = Router();

  router.all('/', async (req, res) => {
    const { entity, ProcessType: processType, DBServer, LoggedUser } = req.query;
    const bitacora = BITACORA();
    const paso = DATA();
    const dbServer = SERVIDORES[String(DBServer ?? '').toLowerCase()] ?? req.dbTarget ?? 'mongodb';

    bitacora.entity = entity ?? '';
    bitacora.processType = processType ?? '';
    bitacora.process = `${processType ?? '?'} ${entity ?? '?'}`;
    bitacora.dbServer = dbServer;
    bitacora.loggedUser = LoggedUser || req.user?.username || 'anonimo';
    paso.method = req.method;
    paso.api = req.originalUrl;
    paso.process = bitacora.process;
    paso.dataReq = req.body && Object.keys(req.body).length ? req.body : [];

    try {
      if (!['GET', 'POST'].includes(req.method)) throw boom.methodNotAllowed('El CRUD solo acepta GET (lecturas) o POST.');
      if (!req.user) throw boom.unauthorized('El CRUD requiere una sesión válida.');
      const manejador = resolverProceso(catalogo, entity, processType);
      if (req.method === 'GET' && !LECTURAS.has(processType)) throw boom.methodNotAllowed(`${processType} se envía con POST.`);

      const resultado = await manejador({ db: dbServer, q: req.query, body: req.body, user: req.user });
      const datos = lista(resultado);
      paso.dataRes = datos;
      paso.messageUSR = `${processType} de ${entity} ejecutado: ${datos.length} registro(s).`;
      paso.messageDEV = `OK ${req.method} ${entity}.${processType} en ${dbServer}.`;
      AddMSG(bitacora, paso, 'OK', processType.startsWith('Add') ? 201 : 200, true);
      OK(bitacora);
    } catch (error) {
      const err = boom.isBoom(error) ? error
        : error.name === 'ValidationError' ? boom.badRequest(error.message)
        : boom.boomify(error, { statusCode: error.statusCode || error.status || 500 });
      paso.messageUSR = err.output.statusCode >= 500 ? 'No se pudo completar la operación. Intenta de nuevo.' : err.output.payload.message;
      paso.messageDEV = error.message;
      AddMSG(bitacora, paso, 'FAIL', err.output.statusCode, true);
      FAIL(bitacora);
    }

    // La consulta de la bitácora no se registra a sí misma para no inflar el historial.
    const registro = entity === 'bitacora' ? { persisted: false, reason: 'Consulta de bitácora' } : await store.guardar(bitacora);
    res.status(bitacora.status).json({ ...bitacora, bitacoraPersisted: registro.persisted });
  });

  return router;
}
