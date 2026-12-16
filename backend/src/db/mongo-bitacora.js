// Bitácora de incidentes en MongoDB (colección «bitacora»). Misma interfaz que ./mock/bitacora.js.
// Cada documento guarda los campos comunes y en "detalles" solo los campos de su tipo de incidente
// (esquema flexible: un ROTURA_RED y un TEMPORAL tienen detalles distintos en la misma colección).
import { ObjectId } from 'mongodb';
import { MONGO } from '../env.js';
import { crearClienteMongo } from './mongo/cliente.js';

const ORIGEN = 'MongoDB · colección «bitacora»';
let cliente = null;
let preparada = null;

// Error que la API devuelve tal cual (ver manejador de errores en app.js).
function errorVisible(mensaje, status = 503) {
  return Object.assign(new Error(mensaje), { status, visible: true });
}

async function coleccion() {
  if (!MONGO.uri) throw errorVisible('La bitácora no está configurada: falta MONGODB_URI en backend/.env.');
  if (!cliente) cliente = crearClienteMongo();
  const col = cliente.db(MONGO.db).collection('bitacora');
  // Índices para los filtros y el orden que usa la pantalla (se crean una sola vez; si existen, no pasa nada).
  preparada ??= Promise.all([
    col.createIndex({ fecha: -1 }),
    col.createIndex({ centro: 1, tipo: 1, gravedad: 1 }),
  ]).catch((e) => {
    preparada = null;
    throw e;
  });
  try {
    await preparada;
  } catch {
    throw errorVisible('No fue posible conectar con MongoDB. Revisa MONGODB_URI y el acceso de red en Atlas.');
  }
  return col;
}

// El frontend trabaja con _id como texto de 24 caracteres hexadecimales.
const aVista = ({ _id, creadoEn, actualizadoEn, ...resto }) => ({ _id: _id.toHexString(), ...resto });
const escaparRegex = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// READ: db.bitacora.find(filtro).sort({ fecha: -1 })
export async function listarIncidentes({ centro, tipo, gravedad, q } = {}) {
  const col = await coleccion();
  const filtro = {};
  if (centro) filtro.centro = centro;
  if (tipo) filtro.tipo = tipo;
  if (gravedad) filtro.gravedad = gravedad;
  const texto = (q ?? '').trim();
  if (texto) {
    const patron = { $regex: escaparRegex(texto), $options: 'i' };
    filtro.$or = [{ descripcion: patron }, { etiquetas: patron }];
  }
  const [docs, total] = await Promise.all([
    col.find(filtro).sort({ fecha: -1, _id: -1 }).toArray(),
    col.countDocuments(),
  ]);
  return { origen: ORIGEN, total, datos: docs.map(aVista) };
}

// CREATE: db.bitacora.insertOne({ ...valor, autor, creadoEn })
export async function crearIncidente(valor, autor) {
  const col = await coleccion();
  const doc = { ...valor, autor, creadoEn: new Date() };
  const { insertedId } = await col.insertOne(doc);
  return aVista({ ...doc, _id: insertedId });
}

// UPDATE: reemplaza los campos editables y conserva autor y fecha de creación.
// db.bitacora.findOneAndReplace({ _id }, { ...valor, autor, creadoEn, actualizadoEn }, { returnDocument: 'after' })
export async function actualizarIncidente(id, valor) {
  const col = await coleccion();
  const _id = new ObjectId(id);
  const actual = await col.findOne({ _id }, { projection: { autor: 1, creadoEn: 1 } });
  if (!actual) return null;
  const doc = await col.findOneAndReplace(
    { _id },
    { ...valor, autor: actual.autor, creadoEn: actual.creadoEn, actualizadoEn: new Date() },
    { returnDocument: 'after' },
  );
  return doc ? aVista(doc) : null;
}

// DELETE: db.bitacora.deleteOne({ _id })
export async function eliminarIncidente(id) {
  const col = await coleccion();
  const { deletedCount } = await col.deleteOne({ _id: new ObjectId(id) });
  return deletedCount === 1;
}

export async function cerrarMongo() {
  if (cliente) await cliente.close();
  cliente = null;
  preparada = null;
}
