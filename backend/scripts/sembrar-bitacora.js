// Carga incidentes de ejemplo en la colección «bitacora» de MongoDB, solo si está vacía.
// Uso (desde backend/):  npm run sembrar:bitacora
// Los centros y tanques coinciden con los datos de prueba de Oracle (scripts_plsql_sigma_aqua.sql
// y DataModeler_monitoreo.sql), para que la bitácora y el resto de la app hablen de lo mismo.
import { MongoClient } from 'mongodb';
import { MONGO } from '../src/env.js';

if (!MONGO.uri) {
  console.error('Falta MONGODB_URI en backend/.env');
  process.exit(1);
}

const incidentes = [
  {
    tipo: 'ROTURA_RED', centro: 'Centro Calbuco 1', tanque: 'Jaula Norte 1', fecha: '2026-12-15T09:30', gravedad: 'ALTA',
    descripcion: 'Rotura de red en el costado norte tras el temporal. Se detectó escape de peces.',
    etiquetas: ['red', 'escape'], acciones: ['Reparación con buzo', 'Aviso a la autoridad marítima'],
    detalles: { pecesEscapados: 300, zonaDanada: 'Costado norte' }, autor: 'operador@sigma-aqua.cl',
  },
  {
    tipo: 'CAMBIO_SENSOR', centro: 'Centro Calbuco 1', tanque: 'Jaula Norte 2', fecha: '2026-12-14T16:45', gravedad: 'BAJA',
    descripcion: 'Se reemplazó el sensor de oxígeno por lecturas inconsistentes.',
    etiquetas: ['sensor', 'oxigeno'], acciones: ['Calibración del sensor nuevo'],
    detalles: { sensorAnterior: 'S-OX-02', sensorNuevo: 'S-OX-04', motivo: 'Lecturas inconsistentes' }, autor: 'admin@sigma-aqua.cl',
  },
  {
    tipo: 'MAREA_ROJA', centro: 'Centro Fiordo 2', fecha: '2026-12-13T08:10', gravedad: 'ALTA',
    descripcion: 'Avistamiento de marea roja cerca del centro. Se suspendió la alimentación.',
    etiquetas: ['algas', 'alimentación'], acciones: ['Suspender alimentación', 'Monitoreo de oxígeno cada 2 horas'],
    detalles: { suspensionAlimentacionHoras: 24, especieAlga: 'Alexandrium catenella' }, autor: 'operador@sigma-aqua.cl',
  },
  {
    tipo: 'TEMPORAL', centro: 'Centro Quellon Sur', tanque: 'Jaula Sur', fecha: '2026-12-12T21:00', gravedad: 'MEDIA',
    descripcion: 'Temporal con vientos fuertes. Se reforzaron los anclajes de las jaulas.',
    etiquetas: ['clima', 'anclajes'], acciones: ['Refuerzo de anclajes'],
    detalles: { vientoKmh: 85, alturaOlaM: 3.2 }, autor: 'admin@sigma-aqua.cl',
  },
  {
    tipo: 'MANTENCION', centro: 'Centro Quellon Sur', tanque: 'Jaula Sur', fecha: '2026-12-11T10:15', gravedad: 'BAJA',
    descripcion: 'Instalación de un aireador nuevo y revisión general del sistema de oxigenación.',
    etiquetas: ['aireación'], acciones: [], detalles: { equipo: 'Aireador AX-200', duracionHoras: 3 }, autor: 'operador@sigma-aqua.cl',
  },
  {
    tipo: 'OTRO', centro: 'Centro Experimental 0', fecha: '2026-12-10T14:00', gravedad: 'BAJA',
    descripcion: 'Visita de inspección sin hallazgos relevantes.', etiquetas: ['inspección'], acciones: [],
    detalles: {}, autor: 'admin@sigma-aqua.cl',
  },
];

const cliente = new MongoClient(MONGO.uri, { serverSelectionTimeoutMS: 8000 });
try {
  const col = cliente.db(MONGO.db).collection('bitacora');
  const existentes = await col.countDocuments();
  if (existentes > 0) {
    console.log(`La colección ya tiene ${existentes} documentos: no se cargó nada.`);
  } else {
    const ahora = new Date();
    const { insertedCount } = await col.insertMany(incidentes.map((d) => ({ ...d, creadoEn: ahora })));
    console.log(`Cargados ${insertedCount} incidentes en ${MONGO.db}.bitacora`);
  }
} finally {
  await cliente.close();
}
