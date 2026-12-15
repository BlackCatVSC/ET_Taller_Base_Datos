// Datos SIMULADOS de alertas (sin Oracle). Misma interfaz que tendrá oracle-alertas.js.
// Campos alineados con ALERTA (+ ACCION_CORRECTIVA). En Oracle las alertas las CREA el trigger
// trg_evaluar_lectura_sensor al insertar una lectura fuera de rango; la app solo las consulta y las atiende.
// Severidades y umbrales alineados con la tabla UMBRAL (ALTA / MEDIA / BAJA).
const alertas = [
  { id: 110, severidad: 'ALTA', sensor: 'Oxígeno disuelto', unidad: 'mg/L', valor: 4.1, valorMin: 5, valorMax: 20, centro: 'Centro Chiloé Norte', tanque: 'Jaula Este 1', fecha: '2026-12-15 08:42', accion: 'Activar aireación de emergencia', estado: 'PENDIENTE' },
  { id: 109, severidad: 'ALTA', sensor: 'Temperatura', unidad: '°C', valor: 17.2, valorMin: 8, valorMax: 16, centro: 'Centro Calbuco', tanque: 'Jaula Sur', fecha: '2026-12-15 07:15', accion: 'Revisar renovación de agua', estado: 'PENDIENTE' },
  { id: 108, severidad: 'MEDIA', sensor: 'pH', unidad: 'pH', valor: 8.7, valorMin: 6.5, valorMax: 8.5, centro: 'Centro Quillaipe', tanque: 'Jaula Norte 1', fecha: '2026-12-14 22:03', accion: 'Monitorear en la próxima ronda', estado: 'PENDIENTE' },
  { id: 107, severidad: 'MEDIA', sensor: 'Salinidad', unidad: 'PSU', valor: 38.2, valorMin: 20, valorMax: 35, centro: 'Centro Magallanes', tanque: 'Jaula Austral', fecha: '2026-12-14 19:30', accion: 'Verificar calibración del sensor', estado: 'PENDIENTE' },
  { id: 106, severidad: 'BAJA', sensor: 'Turbidez', unidad: 'NTU', valor: 16.8, valorMin: 0, valorMax: 15, centro: 'Centro Aysén', tanque: 'Jaula A1', fecha: '2026-12-14 16:10', accion: 'Limpiar sensor', estado: 'PENDIENTE' },
  { id: 105, severidad: 'ALTA', sensor: 'Oxígeno disuelto', unidad: 'mg/L', valor: 3.8, valorMin: 5, valorMax: 20, centro: 'Centro Chiloé Norte', tanque: 'Jaula Norte 2', fecha: '2026-12-13 03:20', accion: 'Activar aireación de emergencia', estado: 'ATENDIDA' },
  { id: 104, severidad: 'ALTA', sensor: 'Temperatura', unidad: '°C', valor: 6.9, valorMin: 8, valorMax: 16, centro: 'Centro Aysén', tanque: 'Jaula A2', fecha: '2026-12-12 23:45', accion: 'Revisar sistema de calefacción', estado: 'ATENDIDA' },
  { id: 103, severidad: 'MEDIA', sensor: 'pH', unidad: 'pH', valor: 6.3, valorMin: 6.5, valorMax: 8.5, centro: 'Centro Calbuco', tanque: 'Jaula Oeste', fecha: '2026-12-12 11:05', accion: 'Monitorear en la próxima ronda', estado: 'ATENDIDA' },
];

let siguienteId = 111;

const dosDigitos = (n) => String(n).padStart(2, '0');
function ahoraTexto() {
  const d = new Date();
  return `${d.getFullYear()}-${dosDigitos(d.getMonth() + 1)}-${dosDigitos(d.getDate())} ${dosDigitos(d.getHours())}:${dosDigitos(d.getMinutes())}`;
}

export async function listarAlertas() {
  const datos = [...alertas].sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
  return { origen: 'Tabla ALERTA + ACCION_CORRECTIVA (generadas por trg_evaluar_lectura_sensor)', datos };
}

export async function totalPendientes() {
  return alertas.filter((a) => a.estado === 'PENDIENTE').length;
}

// En Oracle: UPDATE ALERTA SET ESTADO_ALERTA='ATENDIDA' y ACCION_CORRECTIVA.ESTADO_ACCION='COMPLETADA'.
// Devuelve null si no existe; { yaAtendida: true } si ya estaba atendida.
export async function atenderAlerta(id) {
  const a = alertas.find((x) => x.id === id);
  if (!a) return null;
  if (a.estado === 'ATENDIDA') return { alerta: a, yaAtendida: true };
  a.estado = 'ATENDIDA';
  return { alerta: a, yaAtendida: false };
}

// SOLO MOCK: imita lo que hace trg_evaluar_lectura_sensor en Oracle cuando se inserta una lectura
// fuera de rango. La usa mock/monitoreo.js; no existe en la interfaz real (ahí lo hace el trigger).
export function crearAlertaMock({ severidad, sensor, unidad, valor, valorMin, valorMax, centro, tanque }) {
  const alerta = {
    id: siguienteId++, severidad, sensor, unidad, valor, valorMin, valorMax, centro, tanque,
    fecha: ahoraTexto(), accion: `Revisar sensor ${sensor} del tanque y evaluar parámetros del agua`, estado: 'PENDIENTE',
  };
  alertas.push(alerta);
  return alerta;
}
