// Monitoreo en Oracle. Misma interfaz que ./mock/monitoreo.js.
// Tablas: TANQUE, SENSOR, TIPO_SENSOR, UMBRAL, MEDICIONES_STAGING, HISTORIAL_MEDICIONES, ULTIMAS_MEDICIONES.
// Procesos: PKG_MONITOREO_AGUA (sp_procesar_lecturas_masivas, sp_procesar_todo, fn_calcular_ica).
// Al insertar en HISTORIAL_MEDICIONES actúan los triggers trg_evaluar_lectura_sensor (crea alertas)
// y trg_ventana_mantenimiento (bloquea de 04:00 a 05:59, error -20010).
import { consultar, conConexion, ejecutarConSalida, oracledb } from './oracle/conexion.js';
import { SENSORES, etiquetaSensor, unidadVisible } from './oracle/sensores.js';

const CLAVES = ['ph', 'oxigeno', 'temperatura', 'salinidad', 'turbidez'];

const MENSAJES_ERROR = {
  [-20010]: 'Ventana de mantenimiento: no se permiten operaciones sobre mediciones entre 04:00 y 05:59.',
};
const mensajeDe = (codigo) => (codigo === 0 ? undefined : MENSAJES_ERROR[codigo] ?? `Oracle devolvió el código ${codigo}.`);

// Umbrales generales (UMBRAL sin centro) indexados por clave: { ph: { etiqueta, unidad, min, max, severidad } }
async function umbralesGenerales() {
  const filas = await consultar(
    `SELECT ts.ID_TIPO_SENSOR AS "id", ts.NOMBRE_TIPO_SENSOR AS "nombre", ts.UNIDAD_MEDIDA AS "unidad",
            u.VALOR_MIN AS "min", u.VALOR_MAX AS "max", u.SEVERIDAD AS "severidad"
       FROM UMBRAL u
       JOIN TIPO_SENSOR ts ON ts.ID_TIPO_SENSOR = u.ID_TIPO_SENSOR
      WHERE u.ID_CENTRO IS NULL`,
  );
  const umbrales = {};
  for (const f of filas) {
    const s = SENSORES[String(f.nombre).toUpperCase()];
    if (s) umbrales[s.clave] = { id: f.id, etiqueta: s.etiqueta, unidad: unidadVisible(f.unidad), min: f.min, max: f.max, severidad: f.severidad };
  }
  return umbrales;
}

const fuera = (u, valor) => valor != null && u != null && ((u.min != null && valor < u.min) || (u.max != null && valor > u.max));

export async function listarTanques() {
  const umbrales = await umbralesGenerales();
  const filas = await consultar(
    `SELECT t.ID_TANQUE AS "id", t.NOMBRE_TANQUE AS "nombre", t.ID_CENTRO AS "centroId", c.NOMBRE_CENTRO AS "centro",
            um.VALOR_PH AS "ph", um.VALOR_OXIGENO AS "oxigeno", um.VALOR_TEMPERATURA AS "temperatura",
            um.VALOR_SALINIDAD AS "salinidad", um.VALOR_TURBIDEZ AS "turbidez",
            PKG_MONITOREO_AGUA.fn_calcular_ica(t.ID_TANQUE) AS "ica",
            TO_CHAR(um.FECHA_ACTUALIZACION, 'YYYY-MM-DD HH24:MI') AS "actualizado"
       FROM TANQUE t
       JOIN CENTRO_CULTIVO c ON c.ID_CENTRO = t.ID_CENTRO
       LEFT JOIN ULTIMAS_MEDICIONES um ON um.ID_TANQUE = t.ID_TANQUE
      ORDER BY t.ID_TANQUE`,
  );
  return {
    origen: 'TANQUE + ULTIMAS_MEDICIONES + PKG_MONITOREO_AGUA.fn_calcular_ica',
    umbrales,
    datos: filas.map((t) => ({ ...t, fuera: Object.fromEntries(CLAVES.map((k) => [k, fuera(umbrales[k], t[k])])) })),
  };
}

export async function resumenStaging() {
  const porCentro = await consultar(
    `SELECT s.ID_CENTRO AS "centroId", c.NOMBRE_CENTRO AS "centro", COUNT(*) AS "pendientes"
       FROM MEDICIONES_STAGING s
       JOIN CENTRO_CULTIVO c ON c.ID_CENTRO = s.ID_CENTRO
      WHERE NVL(s.ESTADO_PROCESO, 'PENDIENTE') <> 'PROCESADO'
      GROUP BY s.ID_CENTRO, c.NOMBRE_CENTRO
      ORDER BY s.ID_CENTRO`,
  );
  return { origen: 'MEDICIONES_STAGING', total: porCentro.reduce((s, c) => s + c.pendientes, 0), porCentro };
}

export async function listarHistorial() {
  const filas = await consultar(
    `SELECT h.ID_MEDICION AS "id", t.NOMBRE_TANQUE AS "tanque", ts.NOMBRE_TIPO_SENSOR AS "tipoSensor",
            h.VALOR AS "valor", ts.UNIDAD_MEDIDA AS "unidad",
            TO_CHAR(h.FECHA_HORA, 'YYYY-MM-DD HH24:MI') AS "fecha", h.ESTADO_MEDICION AS "estado"
       FROM HISTORIAL_MEDICIONES h
       JOIN SENSOR s       ON s.ID_SENSOR = h.ID_SENSOR
       JOIN TIPO_SENSOR ts ON ts.ID_TIPO_SENSOR = s.ID_TIPO_SENSOR
       JOIN TANQUE t       ON t.ID_TANQUE = s.ID_TANQUE
      ORDER BY h.ID_MEDICION DESC
      FETCH FIRST 12 ROWS ONLY`,
  );
  return {
    origen: 'HISTORIAL_MEDICIONES',
    datos: filas.map(({ tipoSensor, unidad, estado, ...m }) => ({
      ...m, sensor: etiquetaSensor(tipoSensor), unidad: unidadVisible(unidad), fueraDeRango: estado === 'ALERTA',
    })),
  };
}

// Alertas por centro (para saber cuántas creó el trigger durante un procesamiento).
async function alertasPorCentro(c) {
  const { rows } = await c.execute(
    `SELECT t.ID_CENTRO AS "centroId", COUNT(*) AS "total"
       FROM ALERTA a
       JOIN SENSOR s ON s.ID_SENSOR = a.ID_SENSOR
       JOIN TANQUE t ON t.ID_TANQUE = s.ID_TANQUE
      GROUP BY t.ID_CENTRO`,
  );
  return new Map(rows.map((r) => [r.centroId, r.total]));
}

export async function procesarLecturasCentro(centroId, fecha) {
  const [centro] = await consultar('SELECT NOMBRE_CENTRO AS "nombre" FROM CENTRO_CULTIVO WHERE ID_CENTRO = :id', { id: centroId });
  if (!centro) return null;

  return conConexion(async (c) => {
    const antes = (await alertasPorCentro(c)).get(centroId) ?? 0;
    const { outBinds } = await c.execute(
      `BEGIN
         PKG_MONITOREO_AGUA.sp_procesar_lecturas_masivas(:centro, TO_DATE(:fecha, 'YYYY-MM-DD'), :total, :codigo);
       END;`,
      {
        centro: centroId,
        fecha,
        total: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
        codigo: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
      },
    );
    // El procedimiento deshace su propio trabajo si falla (ROLLBACK TO SAVEPOINT); quien llama confirma.
    if (outBinds.codigo === 0) await c.commit();
    else await c.rollback();
    const despues = (await alertasPorCentro(c)).get(centroId) ?? 0;

    return {
      origen: 'PKG_MONITOREO_AGUA.sp_procesar_lecturas_masivas',
      centro: centro.nombre, fecha,
      totalProcesados: outBinds.total ?? 0,
      codigoError: outBinds.codigo,
      mensaje: mensajeDe(outBinds.codigo),
      alertasGeneradas: despues - antes,
    };
  });
}

// Ejecuta PKG_MONITOREO_AGUA.sp_procesar_todo y arma el detalle por centro a partir de lo que imprime:
//   "    Centro #1 | Fecha 15-12-2026 -> procesados: 3 | codigo error: 0"
const LINEA_CENTRO = /Centro #(\d+) \| Fecha \S+ -> procesados: (\d*) \| codigo error: (-?\d+)/;

export async function procesarTodo() {
  return conConexion(async (c) => {
    const antes = await alertasPorCentro(c);
    const { lineas, error } = await ejecutarConSalida(c, 'BEGIN PKG_MONITOREO_AGUA.sp_procesar_todo; END;');
    if (error) {
      await c.rollback();
      throw error;
    }
    await c.commit();
    const despues = await alertasPorCentro(c);

    const porCentro = new Map();
    for (const linea of lineas) {
      const m = linea.match(LINEA_CENTRO);
      if (!m) continue;
      const id = Number(m[1]);
      const d = porCentro.get(id) ?? { centroId: id, totalProcesados: 0, codigoError: 0 };
      d.totalProcesados += Number(m[2] || 0);
      if (Number(m[3]) !== 0) d.codigoError = Number(m[3]);
      porCentro.set(id, d);
    }

    const nombres = new Map(
      (await c.execute('SELECT ID_CENTRO AS "id", NOMBRE_CENTRO AS "nombre" FROM CENTRO_CULTIVO')).rows.map((r) => [r.id, r.nombre]),
    );
    const detalle = [...porCentro.values()].map((d) => ({
      ...d,
      centro: nombres.get(d.centroId) ?? `Centro #${d.centroId}`,
      mensaje: mensajeDe(d.codigoError),
      alertasGeneradas: (despues.get(d.centroId) ?? 0) - (antes.get(d.centroId) ?? 0),
    }));

    return {
      origen: 'PKG_MONITOREO_AGUA.sp_procesar_todo',
      totalProcesados: detalle.reduce((s, d) => s + d.totalProcesados, 0),
      alertasGeneradas: detalle.reduce((s, d) => s + d.alertasGeneradas, 0),
      detalle,
      salida: lineas.filter(Boolean),
    };
  });
}
