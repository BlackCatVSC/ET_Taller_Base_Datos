// Traduce TIPO_SENSOR.NOMBRE_TIPO_SENSOR (PH, OXIGENO, ...) a la clave y etiqueta que usa el frontend.
export const SENSORES = {
  PH: { clave: 'ph', etiqueta: 'pH' },
  OXIGENO: { clave: 'oxigeno', etiqueta: 'Oxígeno disuelto' },
  TEMPERATURA: { clave: 'temperatura', etiqueta: 'Temperatura' },
  SALINIDAD: { clave: 'salinidad', etiqueta: 'Salinidad' },
  TURBIDEZ: { clave: 'turbidez', etiqueta: 'Turbidez' },
};

export const etiquetaSensor = (nombre) => SENSORES[String(nombre).toUpperCase()]?.etiqueta ?? nombre;

// La tabla guarda la temperatura en "C"; se muestra como °C.
export const unidadVisible = (unidad) => (unidad === 'C' ? '°C' : unidad);
