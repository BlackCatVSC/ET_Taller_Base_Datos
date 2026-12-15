// Datos SIMULADOS de monitoreo (sin Oracle). Misma interfaz que tendrá oracle-monitoreo.js.
// Tablas de referencia: TANQUE, SENSOR, TIPO_SENSOR, UMBRAL, MEDICIONES_STAGING,
// HISTORIAL_MEDICIONES y ULTIMAS_MEDICIONES. Procedimientos: PKG_MONITOREO_AGUA.
import { crearAlertaMock } from './alertas.js';
import { listarCentros } from './centros.js';

// Umbrales generales (tabla UMBRAL) y tipos de sensor (tabla TIPO_SENSOR).
export const TIPOS = {
  ph: { id: 1, etiqueta: 'pH', unidad: 'pH', min: 6.5, max: 8.5, severidad: 'MEDIA' },
  oxigeno: { id: 2, etiqueta: 'Oxígeno disuelto', unidad: 'mg/L', min: 5, max: 20, severidad: 'ALTA' },
  temperatura: { id: 3, etiqueta: 'Temperatura', unidad: '°C', min: 8, max: 16, severidad: 'ALTA' },
  salinidad: { id: 4, etiqueta: 'Salinidad', unidad: 'PSU', min: 20, max: 35, severidad: 'MEDIA' },
  turbidez: { id: 5, etiqueta: 'Turbidez', unidad: 'NTU', min: 0, max: 15, severidad: 'BAJA' },
};
const CLAVES = Object.keys(TIPOS);

const tanque = (id, nombre, centroId, ph, oxigeno, temperatura, salinidad, turbidez) => ({
  id, nombre, centroId, ultimas: { ph, oxigeno, temperatura, salinidad, turbidez }, actualizado: '2026-12-15 06:30',
});

const tanques = [
  tanque(1, 'Jaula Norte 1', 1, 8.7, 8.1, 11, 31, 4),
  tanque(2, 'Jaula Norte 2', 3, 7.4, 7.2, 16.5, 30, 3),
  tanque(3, 'Jaula Sur', 2, 7.6, 8.4, 17.2, 29, 5),
  tanque(4, 'Jaula A1', 4, 7.2, 7.8, 10, 31, 16.8),
  tanque(5, 'Jaula A2', 4, 7.9, 8.8, 9.5, 32, 6),
  tanque(6, 'Jaula Este 1', 3, 7.3, 4.1, 17.5, 33, 5),
  tanque(7, 'Jaula Oeste', 2, 7.2, 8.0, 12, 30, 4),
  tanque(8, 'Jaula Austral', 5, 6.3, 7.5, 12, 38.2, 4),
];

const fueraDeRango = (clave, valor) => valor < TIPOS[clave].min || valor > TIPOS[clave].max;

// Equivale a PKG_MONITOREO_AGUA.fn_calcular_ica: parte de 100 y descuenta
// pH fuera de [6.5, 8.5] -25 | oxígeno < 5 -40 | temperatura fuera de [8, 16] -20.
function calcularIca({ ph, oxigeno, temperatura }) {
  let ica = 100;
  if (ph != null && (ph < 6.5 || ph > 8.5)) ica -= 25;
  if (oxigeno != null && oxigeno < 5) ica -= 40;
  if (temperatura != null && (temperatura < 8 || temperatura > 16)) ica -= 20;
  return Math.max(ica, 0);
}

const hoy = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
// Hora de Chile, igual que el trigger (SYSTIMESTAMP AT TIME ZONE 'America/Santiago').
const horaActual = () => Number(new Intl.DateTimeFormat('es-CL', { timeZone: 'America/Santiago', hour: 'numeric', hourCycle: 'h23' }).format(new Date()));

// Buffer MEDICIONES_STAGING: lecturas crudas pendientes de procesar (se crean con la fecha de hoy).
let idStaging = 1;
const lectura = (centroId, tanqueId, clave, valor) => ({ id: idStaging++, centroId, tanqueId, clave, valor, fecha: hoy() });
let staging = [
  lectura(1, 1, 'ph', 8.8), lectura(1, 1, 'oxigeno', 4.0), lectura(1, 1, 'temperatura', 10),
  lectura(2, 3, 'temperatura', 12), lectura(2, 7, 'ph', 7.1),
  lectura(3, 6, 'oxigeno', 3.5), lectura(3, 2, 'ph', 7.5),
  lectura(4, 4, 'turbidez', 17), lectura(4, 5, 'ph', 7.9),
  lectura(5, 8, 'salinidad', 36.5),
];

// Tabla HISTORIAL_MEDICIONES (solo las más recientes, para mostrar).
let idMedicion = 5000;
const historial = [
  { id: 4999, tanque: 'Jaula Este 1', sensor: 'Oxígeno disuelto', valor: 4.1, unidad: 'mg/L', fecha: '2026-12-15 06:30', fueraDeRango: true },
  { id: 4998, tanque: 'Jaula Sur', sensor: 'Temperatura', valor: 17.2, unidad: '°C', fecha: '2026-12-15 06:30', fueraDeRango: true },
  { id: 4997, tanque: 'Jaula Norte 1', sensor: 'pH', valor: 8.7, unidad: 'pH', fecha: '2026-12-15 06:30', fueraDeRango: true },
];

const nombreCentro = async (id) => (await listarCentros()).datos.find((c) => c.id === id)?.nombre ?? `Centro #${id}`;

function vistaTanque(t, centro) {
  const fuera = Object.fromEntries(CLAVES.map((k) => [k, fueraDeRango(k, t.ultimas[k])]));
  return { id: t.id, nombre: t.nombre, centroId: t.centroId, centro, ...t.ultimas, fuera, ica: calcularIca(t.ultimas), actualizado: t.actualizado };
}

export async function listarTanques() {
  const { datos: centros } = await listarCentros();
  const nombres = new Map(centros.map((c) => [c.id, c.nombre]));
  return {
    origen: 'TANQUE + ULTIMAS_MEDICIONES + PKG_MONITOREO_AGUA.fn_calcular_ica',
    umbrales: Object.fromEntries(CLAVES.map((k) => [k, { ...TIPOS[k] }])),
    datos: tanques.map((t) => vistaTanque(t, nombres.get(t.centroId) ?? `Centro #${t.centroId}`)),
  };
}

export async function resumenStaging() {
  const { datos: centros } = await listarCentros();
  const porCentro = centros
    .map((c) => ({ centroId: c.id, centro: c.nombre, pendientes: staging.filter((s) => s.centroId === c.id).length }))
    .filter((c) => c.pendientes > 0);
  return { origen: 'MEDICIONES_STAGING', total: staging.length, porCentro };
}

export async function listarHistorial() {
  return { origen: 'HISTORIAL_MEDICIONES', datos: [...historial].sort((a, b) => b.id - a.id).slice(0, 12) };
}

// Imita el trigger trg_ventana_mantenimiento (BEFORE INSERT/UPDATE/DELETE, sentencia):
// bloquea de 04:00 a 05:59 (hora de Chile). MOCK_HORA_FORZADA permite mostrarlo en una demo.
function ventanaDeMantenimiento() {
  const forzada = process.env.MOCK_HORA_FORZADA;
  const h = forzada !== undefined && forzada !== '' ? Number(forzada) : horaActual();
  return h >= 4 && h <= 5;
}

// Procesa las lecturas pendientes de un centro y fecha (equivale a sp_procesar_lecturas_masivas).
// Devuelve { totalProcesados, codigoError, mensaje?, alertasGeneradas? }. Como en Oracle, un error se
// informa por código (SQLCODE) y no por excepción.
async function procesarCentro(centroId, fecha) {
  if (ventanaDeMantenimiento()) {
    return {
      totalProcesados: 0, codigoError: -20010,
      mensaje: 'Ventana de mantenimiento: no se permiten operaciones sobre mediciones entre 04:00 y 05:59.',
    };
  }
  const nombre = await nombreCentro(centroId);
  const aProcesar = staging.filter((s) => s.centroId === centroId && s.fecha === fecha);
  let alertasGeneradas = 0;

  for (const s of aProcesar) {
    const t = tanques.find((x) => x.id === s.tanqueId);
    const tipo = TIPOS[s.clave];
    const fuera = fueraDeRango(s.clave, s.valor);
    t.ultimas[s.clave] = s.valor; // refresca ULTIMAS_MEDICIONES
    t.actualizado = `${hoy()} ${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}`;
    historial.push({ id: idMedicion++, tanque: t.nombre, sensor: tipo.etiqueta, valor: s.valor, unidad: tipo.unidad, fecha: t.actualizado, fueraDeRango: fuera });
    if (fuera) { // lo que en Oracle hace trg_evaluar_lectura_sensor
      crearAlertaMock({ severidad: tipo.severidad, sensor: tipo.etiqueta, unidad: tipo.unidad, valor: s.valor, valorMin: tipo.min, valorMax: tipo.max, centro: nombre, tanque: t.nombre });
      alertasGeneradas += 1;
    }
  }
  staging = staging.filter((s) => !(s.centroId === centroId && s.fecha === fecha)); // purga del buffer
  return { totalProcesados: aProcesar.length, codigoError: 0, alertasGeneradas };
}

export async function procesarLecturasCentro(centroId, fecha) {
  const { datos } = await listarCentros();
  const centro = datos.find((c) => c.id === centroId);
  if (!centro) return null;
  return { origen: 'PKG_MONITOREO_AGUA.sp_procesar_lecturas_masivas', centro: centro.nombre, fecha, ...(await procesarCentro(centroId, fecha)) };
}

// Equivale a sp_procesar_todo: procesa cada centro con lecturas pendientes, de forma aislada.
export async function procesarTodo() {
  const centros = [...new Set(staging.map((s) => s.centroId))].sort((a, b) => a - b);
  const detalle = [];
  for (const id of centros) {
    const r = await procesarCentro(id, hoy());
    detalle.push({ centroId: id, centro: await nombreCentro(id), ...r });
  }
  return {
    origen: 'PKG_MONITOREO_AGUA.sp_procesar_todo',
    totalProcesados: detalle.reduce((s, d) => s + d.totalProcesados, 0),
    alertasGeneradas: detalle.reduce((s, d) => s + (d.alertasGeneradas ?? 0), 0),
    detalle,
  };
}
