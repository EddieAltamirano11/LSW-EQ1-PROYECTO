import mongoose from 'mongoose';
import { getSupabaseClient } from '../../../config/supabase.config.js';

// Registro persistente de la bitácora en la base activa (colección MongoDB o tabla Supabase)
// y un arreglo en memoria con las últimas entradas del proceso para consulta inmediata.

const LIMITE_MEMORIA = 200;
const recientes = [];

const procesoSchema = new mongoose.Schema(
  {
    process: String,
    processType: String,
    entity: String,
    dbServer: String,
    loggedUser: String,
    success: Boolean,
    status: Number,
    messageUSR: String,
    messageDEV: String,
    countData: Number,
    countDataReq: Number,
    countDataRes: Number,
    durationMs: Number,
    startedAt: Date,
    finishedAt: Date,
    data: { type: Array, default: [] },
  },
  { versionKey: false, collection: 'bitacora_procesos' }
);

export const ProcesoBitacora = mongoose.models.ProcesoBitacora
  ?? mongoose.model('ProcesoBitacora', procesoSchema, 'bitacora_procesos');

// Resumen guardado: los pasos conservan sus mensajes pero no las respuestas completas.
function resumen(bitacora) {
  const { data, ...cabecera } = bitacora;
  return {
    ...cabecera,
    data: data.map(({ dataRes, ...paso }) => paso),
  };
}

function aSupabase(entrada) {
  return {
    process: entrada.process,
    process_type: entrada.processType,
    entity: entrada.entity,
    db_server: entrada.dbServer,
    logged_user: entrada.loggedUser,
    success: entrada.success,
    status: entrada.status,
    message_usr: entrada.messageUSR,
    message_dev: entrada.messageDEV,
    count_data: entrada.countData,
    count_data_req: entrada.countDataReq,
    count_data_res: entrada.countDataRes,
    duration_ms: entrada.durationMs,
    started_at: entrada.startedAt,
    finished_at: entrada.finishedAt,
    data: entrada.data,
  };
}

function desdeSupabase(row) {
  return {
    id: row.id,
    process: row.process,
    processType: row.process_type,
    entity: row.entity,
    dbServer: row.db_server,
    loggedUser: row.logged_user,
    success: row.success,
    status: row.status,
    messageUSR: row.message_usr,
    messageDEV: row.message_dev,
    countData: row.count_data,
    countDataReq: row.count_data_req,
    countDataRes: row.count_data_res,
    durationMs: row.duration_ms,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    data: row.data ?? [],
  };
}

export function createBitacoraStore({ mongo = ProcesoBitacora, supabase = getSupabaseClient } = {}) {
  async function guardar(bitacora) {
    const entrada = resumen(bitacora);
    recientes.unshift(entrada);
    if (recientes.length > LIMITE_MEMORIA) recientes.length = LIMITE_MEMORIA;
    try {
      if (entrada.dbServer === 'supabase') {
        const { error } = await supabase().from('tbl_bitacora_procesos').insert([aSupabase(entrada)]);
        if (error) throw error;
      } else {
        if (mongoose.connection.readyState !== 1 && mongo === ProcesoBitacora) throw new Error('MongoDB desconectado.');
        await mongo.create(entrada);
      }
      return { persisted: true };
    } catch (error) {
      console.warn(`[Bitácora] No se guardó en ${entrada.dbServer}: ${error.message}`);
      return { persisted: false, reason: error.message };
    }
  }

  async function consultar(dbServer, { limit = 50, entity, success } = {}) {
    if (dbServer === 'supabase') {
      let query = supabase().from('tbl_bitacora_procesos').select('*').order('started_at', { ascending: false }).limit(limit);
      if (entity) query = query.eq('entity', entity);
      if (success !== undefined) query = query.eq('success', success);
      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []).map(desdeSupabase);
    }
    const filtro = {};
    if (entity) filtro.entity = entity;
    if (success !== undefined) filtro.success = success;
    const docs = await mongo.find(filtro).sort({ startedAt: -1 }).limit(limit).lean();
    return docs.map(({ _id, ...doc }) => ({ id: String(_id), ...doc }));
  }

  return { guardar, consultar, recientes: () => [...recientes] };
}

export const bitacoraStore = createBitacoraStore();
