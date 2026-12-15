// Definición de los tipos de incidente y de sus campos específicos.
// Es la fuente única para validar (backend) y para armar el formulario (frontend, vía GET /api/bitacora/tipos).
// En MongoDB cada documento guarda SOLO los campos de su tipo dentro de "detalles": eso es lo que
// justifica usar una base de documentos (esquema flexible) frente a tablas con columnas fijas.

export const GRAVEDADES = ['ALTA', 'MEDIA', 'BAJA'];

// campo: { clave, etiqueta, tipo: 'numero' | 'texto' }
export const TIPOS = {
  ROTURA_RED: {
    etiqueta: 'Rotura de red',
    campos: [
      { clave: 'pecesEscapados', etiqueta: 'Peces escapados (aprox.)', tipo: 'numero' },
      { clave: 'zonaDanada', etiqueta: 'Zona dañada', tipo: 'texto' },
    ],
  },
  CAMBIO_SENSOR: {
    etiqueta: 'Cambio de sensor',
    campos: [
      { clave: 'sensorAnterior', etiqueta: 'Sensor anterior', tipo: 'texto' },
      { clave: 'sensorNuevo', etiqueta: 'Sensor nuevo', tipo: 'texto' },
      { clave: 'motivo', etiqueta: 'Motivo', tipo: 'texto' },
    ],
  },
  MAREA_ROJA: {
    etiqueta: 'Marea roja / floración algal',
    campos: [
      { clave: 'suspensionAlimentacionHoras', etiqueta: 'Alimentación suspendida (horas)', tipo: 'numero' },
      { clave: 'especieAlga', etiqueta: 'Especie de alga', tipo: 'texto' },
    ],
  },
  TEMPORAL: {
    etiqueta: 'Temporal / clima adverso',
    campos: [
      { clave: 'vientoKmh', etiqueta: 'Viento (km/h)', tipo: 'numero' },
      { clave: 'alturaOlaM', etiqueta: 'Altura de ola (m)', tipo: 'numero' },
    ],
  },
  MANTENCION: {
    etiqueta: 'Mantención de equipo',
    campos: [
      { clave: 'equipo', etiqueta: 'Equipo', tipo: 'texto' },
      { clave: 'duracionHoras', etiqueta: 'Duración (horas)', tipo: 'numero' },
    ],
  },
  OTRO: { etiqueta: 'Otro', campos: [] },
};

export const catalogoTipos = () =>
  Object.entries(TIPOS).map(([clave, t]) => ({ clave, etiqueta: t.etiqueta, campos: t.campos }));
