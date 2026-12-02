// Bitácora de procesos: cada petición al microservicio CRUD construye un objeto bitácora
// que acumula los pasos (DATA) ejecutados, sus mensajes para el usuario y para el desarrollador,
// y el resultado final. OK() y FAIL() la cierran con el código HTTP correspondiente.

export function BITACORA() {
  return {
    success: false,
    status: 0,
    process: '',
    processType: '',
    entity: '',
    dbServer: '',
    loggedUser: '',
    messageUSR: '',
    messageDEV: '',
    countData: 0,
    countDataReq: 0,
    countDataRes: 0,
    countMsgUSR: 0,
    countMsgDEV: 0,
    startedAt: new Date().toISOString(),
    finishedAt: null,
    durationMs: 0,
    data: [],
  };
}

export function DATA() {
  return {
    success: false,
    status: 0,
    process: '',
    principal: false,
    secuencia: 0,
    countDataReq: 0,
    countDataRes: 0,
    countFile: 0,
    messageUSR: '',
    messageDEV: '',
    method: '',
    api: '',
    dataReq: [],
    dataRes: [],
    file: [],
  };
}

const contar = valor => (Array.isArray(valor) ? valor.length : valor == null ? 0 : 1);

// Agrega un paso a la bitácora. tipo: 'OK' o 'FAIL'.
export function AddMSG(bitacora, data, tipo, status, principal = false) {
  const paso = { ...data };
  paso.success = tipo === 'OK';
  paso.status = status;
  paso.principal = principal;
  paso.secuencia = bitacora.data.length + 1;
  paso.countDataReq = contar(paso.dataReq);
  paso.countDataRes = contar(paso.dataRes);
  paso.countFile = contar(paso.file);

  bitacora.data.push(paso);
  bitacora.countData = bitacora.data.length;
  bitacora.success = paso.success;
  bitacora.status = status;
  if (paso.messageUSR) { bitacora.messageUSR = paso.messageUSR; bitacora.countMsgUSR += 1; }
  if (paso.messageDEV) { bitacora.messageDEV = paso.messageDEV; bitacora.countMsgDEV += 1; }
  if (principal) {
    bitacora.countDataReq = paso.countDataReq;
    bitacora.countDataRes = paso.countDataRes;
  }
  return bitacora;
}

function cerrar(bitacora) {
  bitacora.finishedAt = new Date().toISOString();
  bitacora.durationMs = Date.parse(bitacora.finishedAt) - Date.parse(bitacora.startedAt);
  return bitacora;
}

export function OK(bitacora) {
  bitacora.success = true;
  if (!bitacora.status) bitacora.status = 200;
  return cerrar(bitacora);
}

export function FAIL(bitacora) {
  bitacora.success = false;
  if (!bitacora.status || bitacora.status < 400) bitacora.status = 500;
  return cerrar(bitacora);
}
