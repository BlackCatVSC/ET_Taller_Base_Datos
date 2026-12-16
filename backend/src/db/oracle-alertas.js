// Alertas en Oracle (ALERTA + ACCION_CORRECTIVA). Misma interfaz que ./mock/alertas.js.
// Las alertas las CREA el trigger trg_evaluar_lectura_sensor al insertar una lectura fuera de rango;
// la aplicación solo las consulta y las marca como atendidas.
import { consultar, conConexion } from './oracle/conexion.js';
import { etiquetaSensor, unidadVisible } from './oracle/sensores.js';

const SQL_ALERTAS = `
  SELECT a.ID_ALERTA                                    AS "id",
         NVL(a.SEVERIDAD, 'MEDIA')                      AS "severidad",
         ts.NOMBRE_TIPO_SENSOR                          AS "tipoSensor",
         ts.UNIDAD_MEDIDA                               AS "unidad",
         a.VALOR                                        AS "valor",
         a.VALOR_MIN                                    AS "valorMin",
         a.VALOR_MAX                                    AS "valorMax",
         c.NOMBRE_CENTRO                                AS "centro",
         t.NOMBRE_TANQUE                                AS "tanque",
         TO_CHAR(a.FECHA_ALERTA, 'YYYY-MM-DD HH24:MI')  AS "fecha",
         (SELECT ac.DESCRIPCION_ACCION FROM ACCION_CORRECTIVA ac
           WHERE ac.ID_ALERTA = a.ID_ALERTA
           ORDER BY ac.ID_ACCION FETCH FIRST 1 ROW ONLY) AS "accion",
         UPPER(NVL(a.ESTADO_ALERTA, 'PENDIENTE'))       AS "estado"
    FROM ALERTA a
    JOIN SENSOR s         ON s.ID_SENSOR = a.ID_SENSOR
    JOIN TIPO_SENSOR ts   ON ts.ID_TIPO_SENSOR = s.ID_TIPO_SENSOR
    JOIN TANQUE t         ON t.ID_TANQUE = s.ID_TANQUE
    JOIN CENTRO_CULTIVO c ON c.ID_CENTRO = t.ID_CENTRO`;

const adaptar = ({ tipoSensor, unidad, ...a }) => ({
  ...a, sensor: etiquetaSensor(tipoSensor), unidad: unidadVisible(unidad),
});

export async function listarAlertas() {
  const filas = await consultar(`${SQL_ALERTAS} ORDER BY a.FECHA_ALERTA DESC, a.ID_ALERTA DESC`);
  return { origen: 'Tabla ALERTA + ACCION_CORRECTIVA (generadas por trg_evaluar_lectura_sensor)', datos: filas.map(adaptar) };
}

export async function totalPendientes() {
  const [f] = await consultar('SELECT PKG_MONITOREO_AGUA.fn_total_alertas_pendientes AS "total" FROM DUAL');
  return f.total;
}

// Marca la alerta como ATENDIDA y completa sus acciones correctivas, en una sola transacción.
// Devuelve null si no existe; { yaAtendida: true } si ya estaba atendida.
export async function atenderAlerta(id) {
  return conConexion(async (c) => {
    const { rows } = await c.execute(`${SQL_ALERTAS} WHERE a.ID_ALERTA = :id`, { id });
    if (!rows.length) return null;
    const alerta = adaptar(rows[0]);
    if (alerta.estado === 'ATENDIDA') return { alerta, yaAtendida: true };

    await c.execute(`UPDATE ALERTA SET ESTADO_ALERTA = 'ATENDIDA' WHERE ID_ALERTA = :id`, { id });
    await c.execute(
      `UPDATE ACCION_CORRECTIVA SET ESTADO_ACCION = 'COMPLETADA', FECHA_ACCION = SYSDATE WHERE ID_ALERTA = :id`,
      { id },
    );
    await c.commit();
    return { alerta: { ...alerta, estado: 'ATENDIDA' }, yaAtendida: false };
  });
}
