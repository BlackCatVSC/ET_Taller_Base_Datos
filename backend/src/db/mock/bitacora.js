// Documentos SIMULADOS de la colección "bitacora" (sin MongoDB). Misma interfaz que tendrá mongo-bitacora.js.
// Cada documento tiene _id (ObjectId de 24 hex), los campos comunes y "detalles" con campos propios de su tipo.
import { randomBytes } from 'node:crypto';

const nuevoId = () => randomBytes(12).toString('hex');
const ORIGEN = 'MongoDB · colección «bitacora»';

const docs = [
  {
    _id: nuevoId(), tipo: 'ROTURA_RED', centro: 'Centro Chiloé Norte', tanque: 'Jaula Este 1', fecha: '2026-12-15T09:30',
    gravedad: 'ALTA', descripcion: 'Rotura de red en el costado norte tras el temporal. Se detectó escape de peces.',
    etiquetas: ['red', 'escape'], acciones: ['Reparación con buzo', 'Aviso a la autoridad marítima'],
    detalles: { pecesEscapados: 300, zonaDanada: 'Costado norte' }, alertaId: 110, autor: 'operador@sigma-aqua.cl',
  },
  {
    _id: nuevoId(), tipo: 'CAMBIO_SENSOR', centro: 'Centro Calbuco', tanque: 'Jaula Sur', fecha: '2026-12-14T16:45',
    gravedad: 'BAJA', descripcion: 'Se reemplazó el sensor de temperatura por lecturas inconsistentes.',
    etiquetas: ['sensor', 'temperatura'], acciones: ['Calibración del sensor nuevo'],
    detalles: { sensorAnterior: 'TEMP-0231', sensorNuevo: 'TEMP-0388', motivo: 'Lecturas inconsistentes' }, autor: 'admin@sigma-aqua.cl',
  },
  {
    _id: nuevoId(), tipo: 'MAREA_ROJA', centro: 'Centro Calbuco', fecha: '2026-12-13T08:10',
    gravedad: 'ALTA', descripcion: 'Avistamiento de marea roja cerca del centro. Se suspendió la alimentación.',
    etiquetas: ['algas', 'alimentación'], acciones: ['Suspender alimentación', 'Monitoreo de oxígeno cada 2 horas'],
    detalles: { suspensionAlimentacionHoras: 24, especieAlga: 'Alexandrium catenella' }, autor: 'operador@sigma-aqua.cl',
  },
  {
    _id: nuevoId(), tipo: 'TEMPORAL', centro: 'Centro Magallanes', fecha: '2026-12-12T21:00',
    gravedad: 'MEDIA', descripcion: 'Temporal con vientos fuertes. Se reforzaron los anclajes de las jaulas.',
    etiquetas: ['clima', 'anclajes'], acciones: ['Refuerzo de anclajes'],
    detalles: { vientoKmh: 85, alturaOlaM: 3.2 }, autor: 'admin@sigma-aqua.cl',
  },
  {
    _id: nuevoId(), tipo: 'MANTENCION', centro: 'Centro Aysén', tanque: 'Jaula A1', fecha: '2026-12-11T10:15',
    gravedad: 'BAJA', descripcion: 'Instalación de un aireador nuevo y revisión general del sistema de oxigenación.',
    etiquetas: ['aireación'], acciones: [], detalles: { equipo: 'Aireador AX-200', duracionHoras: 3 }, autor: 'operador@sigma-aqua.cl',
  },
  {
    _id: nuevoId(), tipo: 'OTRO', centro: 'Centro Quillaipe', fecha: '2026-12-10T14:00',
    gravedad: 'BAJA', descripcion: 'Visita de inspección sin hallazgos relevantes.', etiquetas: ['inspección'], acciones: [],
    detalles: {}, autor: 'admin@sigma-aqua.cl',
  },
];

const clonar = (d) => JSON.parse(JSON.stringify(d));

// Equivale a: db.bitacora.find(filtro).sort({ fecha: -1 })
// filtro: { centro, tipo, gravedad, q } (q = búsqueda de texto en descripción y etiquetas)
export async function listarIncidentes({ centro, tipo, gravedad, q } = {}) {
  const texto = (q ?? '').trim().toLowerCase();
  const datos = docs
    .filter((d) => (!centro || d.centro === centro) && (!tipo || d.tipo === tipo) && (!gravedad || d.gravedad === gravedad))
    .filter((d) => !texto || d.descripcion.toLowerCase().includes(texto) || d.etiquetas.some((e) => e.toLowerCase().includes(texto)))
    .sort((a, b) => (a.fecha < b.fecha ? 1 : -1))
    .map(clonar);
  return { origen: ORIGEN, total: docs.length, datos };
}

// Equivale a: db.bitacora.insertOne({ ...valor, autor, creadoEn })
export async function crearIncidente(valor, autor) {
  const doc = { _id: nuevoId(), ...valor, autor };
  docs.push(doc);
  return clonar(doc);
}

// Equivale a: db.bitacora.findOneAndUpdate({ _id }, { $set: valor }, { returnDocument: 'after' }) -> null si no existe
export async function actualizarIncidente(id, valor) {
  const i = docs.findIndex((d) => d._id === id);
  if (i < 0) return null;
  const { autor } = docs[i];
  docs[i] = { _id: id, ...valor, autor }; // reemplaza los campos editables; conserva el autor original
  return clonar(docs[i]);
}

// Equivale a: db.bitacora.deleteOne({ _id }) -> false si no existía
export async function eliminarIncidente(id) {
  const i = docs.findIndex((d) => d._id === id);
  if (i < 0) return false;
  docs.splice(i, 1);
  return true;
}
