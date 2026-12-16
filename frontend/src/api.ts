// Todas las llamadas al backend pasan por aquí.

export type Usuario = { id: number; email: string; rol: string };
export type LoginOk = { token: string; usuario: Usuario };

export class ApiError extends Error {
  status: number;
  intentosRestantes?: number;
  bloqueada?: boolean;
  constructor(mensaje: string, status: number, extra: { intentosRestantes?: number; bloqueada?: boolean } = {}) {
    super(mensaje);
    this.status = status;
    this.intentosRestantes = extra.intentosRestantes;
    this.bloqueada = extra.bloqueada;
  }
}

// ---------- Llamadas con sesión ----------

const CLAVE_SESION = 'sigma-aqua-sesion';

function tokenActual(): string | null {
  try {
    return JSON.parse(sessionStorage.getItem(CLAVE_SESION) ?? 'null')?.token ?? null;
  } catch {
    return null;
  }
}

async function pedir<T>(ruta: string, metodo: 'GET' | 'POST' | 'DELETE' = 'GET'): Promise<T> {
  let resp: Response;
  try {
    resp = await fetch(ruta, { method: metodo, headers: { Authorization: `Bearer ${tokenActual() ?? ''}` } });
  } catch {
    throw new ApiError('No se pudo conectar con el servidor.', 0);
  }
  const datos = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    if (resp.status === 401) {
      // Sesión vencida: se limpia y se vuelve al login.
      sessionStorage.removeItem(CLAVE_SESION);
      window.location.assign('/login');
    }
    throw new ApiError(datos.error ?? 'Error en la solicitud.', resp.status);
  }
  return datos as T;
}

export type Tarjeta = { valor: number; origen: string };
export type Resumen = {
  centrosActivos: Tarjeta;
  biomasaTotalTon: Tarjeta;
  alertasPendientes: Tarjeta;
  lecturasPendientes: Tarjeta;
};
export type IcaTanque = { tanque: string; valor: number };
export type Alerta = {
  id: number; severidad: 'ALTA' | 'MEDIA' | 'BAJA'; sensor: string; valor: number;
  unidad: string; centro: string; accion: string; fecha: string;
};
export type CentroAuditoria = {
  id: number; nombre: string; zona: string; lotes: number; densidad: number; estado: string;
};
type ConOrigen<T> = { origen: string; datos: T };

export const getResumen = () => pedir<Resumen>('/api/dashboard/resumen');
export const getIca = () => pedir<ConOrigen<IcaTanque[]>>('/api/dashboard/ica');
export const getAlertas = () => pedir<ConOrigen<Alerta[]>>('/api/dashboard/alertas');
export const getAuditoria = () => pedir<ConOrigen<CentroAuditoria[]>>('/api/dashboard/auditoria');
export const ejecutarAuditoria = () =>
  pedir<{ ejecutadoEn: string; centrosAuditados: number; origen: string }>('/api/dashboard/auditoria/ejecutar', 'POST');

// ---------- Monitoreo ----------
export type ParametroClave = 'ph' | 'oxigeno' | 'temperatura' | 'salinidad' | 'turbidez';
export type Umbral = { etiqueta: string; unidad: string; min: number; max: number; severidad: string };
export type TanqueMonitoreo = {
  id: number; nombre: string; centroId: number; centro: string; ica: number; actualizado: string;
  fuera: Record<ParametroClave, boolean>;
} & Record<ParametroClave, number>;
export type StagingResumen = {
  origen: string; total: number; porCentro: { centroId: number; centro: string; pendientes: number }[];
};
export type Medicion = {
  id: number; tanque: string; sensor: string; valor: number; unidad: string; fecha: string; fueraDeRango: boolean;
};
export type ResultadoProceso = {
  origen: string; totalProcesados: number; codigoError: number; mensaje?: string; alertasGeneradas?: number;
};
export type ResultadoCentro = ResultadoProceso & { centro: string; fecha: string };
export type ResultadoTodo = {
  origen: string; totalProcesados: number; alertasGeneradas?: number;
  detalle: (ResultadoProceso & { centroId: number; centro: string })[];
};

export const getTanques = () =>
  pedir<{ origen: string; umbrales: Record<ParametroClave, Umbral>; datos: TanqueMonitoreo[] }>('/api/monitoreo/tanques');
export const getStaging = () => pedir<StagingResumen>('/api/monitoreo/staging');
export const getHistorial = () => pedir<{ origen: string; datos: Medicion[] }>('/api/monitoreo/historial');

async function enviarJson<T>(ruta: string, cuerpo?: unknown, metodo: 'POST' | 'PUT' = 'POST'): Promise<T> {
  let resp: Response;
  try {
    resp = await fetch(ruta, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenActual() ?? ''}` },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
  } catch {
    throw new ApiError('No se pudo conectar con el servidor.', 0);
  }
  const datos = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    if (resp.status === 401) {
      sessionStorage.removeItem(CLAVE_SESION);
      window.location.assign('/login');
    }
    throw new ApiError(datos.error ?? 'Error en la solicitud.', resp.status);
  }
  return datos as T;
}
export const procesarCentro = (centroId: number, fecha: string) =>
  enviarJson<ResultadoCentro>('/api/monitoreo/procesar', { centroId, fecha });
export const procesarTodo = () => enviarJson<ResultadoTodo>('/api/monitoreo/procesar-todo');

// ---------- Bitácora (MongoDB) ----------
export type CampoTipo = { clave: string; etiqueta: string; tipo: 'numero' | 'texto' };
export type TipoIncidente = { clave: string; etiqueta: string; campos: CampoTipo[] };
export type Gravedad = 'ALTA' | 'MEDIA' | 'BAJA';
export type IncidenteEntrada = {
  tipo: string; centro: string; tanque?: string; fecha: string; gravedad: Gravedad; descripcion: string;
  etiquetas: string[]; acciones: string[]; detalles: Record<string, string | number>; alertaId?: number;
};
export type Incidente = IncidenteEntrada & { _id: string; autor: string };
export type FiltroBitacora = { centro?: string; tipo?: string; gravedad?: string; q?: string };

export const getTiposBitacora = () => pedir<{ gravedades: Gravedad[]; tipos: TipoIncidente[] }>('/api/bitacora/tipos');
export function getBitacora(filtro: FiltroBitacora = {}) {
  const p = new URLSearchParams();
  Object.entries(filtro).forEach(([k, v]) => { if (v) p.set(k, v); });
  const qs = p.toString();
  return pedir<{ origen: string; total: number; datos: Incidente[] }>(`/api/bitacora${qs ? `?${qs}` : ''}`);
}
export const crearIncidente = (d: IncidenteEntrada) =>
  enviarJson<{ incidente: Incidente }>('/api/bitacora', d);
export const actualizarIncidente = (id: string, d: IncidenteEntrada) =>
  enviarJson<{ incidente: Incidente }>(`/api/bitacora/${id}`, d, 'PUT');
export const eliminarIncidente = (id: string) => pedir<{ ok: boolean }>(`/api/bitacora/${id}`, 'DELETE');

// ---------- Alertas ----------
export type AlertaDetalle = Alerta & {
  valorMin: number; valorMax: number; tanque: string; estado: 'PENDIENTE' | 'ATENDIDA';
};
export const getAlertasTodas = () => pedir<ConOrigen<AlertaDetalle[]>>('/api/alertas');
export const atenderAlerta = (id: number) => pedir<{ alerta: AlertaDetalle }>(`/api/alertas/${id}/atender`, 'POST');

// Aviso para que la campana de la barra superior se actualice.
export const EVENTO_ALERTAS = 'sigma-alertas-cambio';

// ---------- Centros ----------
export type CentroResumen = {
  id: number; nombre: string; zona: string; region: string; estado: string;
  lotesActivos: number; densidadKgM3: number; densidadMaxKgM3: number; estadoOperativo: string;
};
export type CentroDetalle = CentroResumen & {
  ubicacion: string | null; volumenM3: number | null; tipoAgua: string | null; profundidadM: number | null; fechaInicio: string | null; biomasaTotalKg: number;
};
export type Lote = {
  id: number; especie: string; fechaIngreso: string; cantidadInicial: number; cantidadActual: number;
  pesoPromedioG: number; estado: string; biomasaKg: number; mortalidadPct: number;
  pesos: number[]; crecimientoPct: number | null; requiereAtencion: boolean;
};
export type ResultadoAuditoriaCentro = {
  origen: string; ejecutadoEn: string; centro: string; densidadKgM3: number; densidadMaxKgM3: number; estadoOperativo: string;
};

export const getCentros = () => pedir<ConOrigen<CentroResumen[]>>('/api/centros');
export const getCentro = (id: number) =>
  pedir<{ origen: string; centro: CentroDetalle; lotes: Lote[] }>(`/api/centros/${id}`);
export const auditarCentro = (id: number) => pedir<ResultadoAuditoriaCentro>(`/api/centros/${id}/auditar`, 'POST');

export async function login(email: string, password: string): Promise<LoginOk> {
  let resp: Response;
  try {
    resp = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
  } catch {
    throw new ApiError('No se pudo conectar con el servidor.', 0);
  }
  const datos = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new ApiError(datos.error ?? 'Error al iniciar sesión.', resp.status, {
      intentosRestantes: datos.intentosRestantes,
      bloqueada: datos.bloqueada,
    });
  }
  return datos as LoginOk;
}
