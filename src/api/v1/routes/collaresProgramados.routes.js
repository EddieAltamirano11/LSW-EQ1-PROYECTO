import { Router } from 'express';
import boom from '@hapi/boom';
import { cancelar, listar, programar } from '../services/collaresProgramados.js';

// Un router por broker programable (WEBULL o IBKR); comparten la cola y sus reglas.
export function rutasProgramados(broker) {
  const router = Router();
  router.use((req, res, next) =>
    req.user?.userId
      ? next()
      : next(boom.unauthorized('Inicia sesión para administrar solicitudes programadas.')),
  );
  router.get('/', async (req, res, next) => {
    try {
      res.json(await listar(req.user.userId, req.dbTarget, broker));
    } catch (error) {
      next(error);
    }
  });
  router.post('/', async (req, res, next) => {
    try {
      res.status(202).json(await programar(req.body, req.user.userId, req.dbTarget, {}, broker));
    } catch (error) {
      next(error);
    }
  });
  router.delete('/:id', async (req, res, next) => {
    try {
      await cancelar(req.params.id, req.user.userId, req.dbTarget, broker);
      res.sendStatus(204);
    } catch (error) {
      next(error);
    }
  });
  return router;
}

export default rutasProgramados('WEBULL');
