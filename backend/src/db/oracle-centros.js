// Centros y lotes en Oracle. Misma interfaz que ./mock/centros.js.
// Los cálculos de negocio (biomasa, densidad, crecimiento, auditoría) los hace PKG_SIGMA_AQUA;
// aquí solo se consultan y se adaptan al formato que espera el frontend.
import { consultar, conConexion, ejecutarConSalida } from './oracle/conexion.js';

const SQL_CENTROS = `
  SELECT c.ID_CENTRO                                        AS "id",
         c.NOMBRE_CENTRO                                    AS "nombre",
         NVL(z.NOMBRE_ZONA, 'Sin zona')                     AS "zona",
         z.REGION_ZONA                                      AS "region",
         UPPER(NVL(z.ESTADO_ZONA, 'OPERATIVA'))             AS "estadoZona",
         UPPER(NVL(c.ESTADO_CENTRO, 'ACTIVO'))              AS "estado",
         (SELECT COUNT(*) FROM LOTE l
           WHERE l.ID_CENTRO = c.ID_CENTRO
             AND UPPER(NVL(l.ESTADO_LOTE, 'ACTIVO')) = 'ACTIVO') AS "lotesActivos",
         PKG_SIGMA_AQUA.fn_densidad_centro(c.ID_CENTRO)     AS "densidad",
         c.DENSIDAD_MAXIMA_KG_M3                            AS "densidadMaxKgM3",
         c.UBICACION_CENTRO                                 AS "ubicacion",
         c.VOLUMEN_CENTRO_M3                                AS "volumenM3",
         c.TIPO_AGUA_CENTRO                                 AS "tipoAgua",
         c.PROFUNDIDAD_CENTRO                               AS "profundidadM",
         TO_CHAR(c.FECHA_INICIO_CENTRO, 'YYYY-MM-DD')       AS "fechaInicio"
    FROM CENTRO_CULTIVO c
    LEFT JOIN ZONA_SANITARIA z ON z.ID_ZONA = c.ID_ZONA`;

// Mismo criterio que el mock (sobre el máximo = SOBREDENSIDAD, sobre el 90 % = ADVERTENCIA), más los dos
// casos que sp_auditar_centro también rechaza: volumen 0 (ZERO_DIVIDE) y zona no operativa (RN-002).
function estadoOperativo(c, densidad) {
  if (c.estado !== 'ACTIVO') return 'INACTIVO';
  if (!c.volumenM3) return 'SIN VOLUMEN';
  if (c.estadoZona !== 'OPERATIVA') return 'RESTRINGIDA';
  if (densidad > c.densidadMaxKgM3) return 'SOBREDENSIDAD';
  if (densidad > c.densidadMaxKgM3 * 0.9) return 'ADVERTENCIA';
  return 'OK';
}

function resumenCentro(c) {
  // fn_densidad_centro devuelve NULL si el volumen es 0: se muestra como 0.
  const densidad = Number((c.densidad ?? 0).toFixed(1));
  return {
    id: c.id, nombre: c.nombre, zona: c.zona, region: c.region, estado: c.estado, estadoZona: c.estadoZona,
    lotesActivos: c.lotesActivos, densidadKgM3: densidad, densidadMaxKgM3: c.densidadMaxKgM3,
    estadoOperativo: estadoOperativo(c, densidad),
  };
}

export async function listarCentros() {
  const filas = await consultar(`${SQL_CENTROS} ORDER BY c.ID_CENTRO`);
  return { origen: 'CENTRO_CULTIVO + PKG_SIGMA_AQUA.fn_densidad_centro', datos: filas.map(resumenCentro) };
}

export async function detalleCentro(id) {
  const [c] = await consultar(`${SQL_CENTROS} WHERE c.ID_CENTRO = :id`, { id });
  if (!c) return null;

  // Peso promedio: último muestreo con peso (1500 g si no hay, igual que gc_peso_defecto_gr del package).
  const lotes = await consultar(
    `SELECT l.ID_LOTE                                         AS "id",
            e.NOMBRE_COMUN_ESPECIE                            AS "especie",
            TO_CHAR(l.FECHA_INGRESO_LOTE, 'YYYY-MM-DD')       AS "fechaIngreso",
            l.CANTIDAD_INICIAL_LOTE                           AS "cantidadInicial",
            NVL(l.CANTIDAD_ACTUAL_LOTE, 0)                    AS "cantidadActual",
            NVL((SELECT m.PESO_PROMEDIO_MUES FROM MUESTREO m
                  WHERE m.ID_LOTE = l.ID_LOTE AND m.PESO_PROMEDIO_MUES IS NOT NULL
                  ORDER BY m.FECHA_MUES DESC FETCH FIRST 1 ROW ONLY), 1500) AS "pesoPromedioG",
            UPPER(NVL(l.ESTADO_LOTE, 'ACTIVO'))               AS "estado",
            ROUND(NVL(PKG_SIGMA_AQUA.fn_biomasa_lote(l.ID_LOTE), 0)) AS "biomasaKg",
            (SELECT NVL(SUM(mo.CANTIDAD_MORT), 0) FROM MORTALIDAD mo
              WHERE mo.ID_LOTE = l.ID_LOTE)                   AS "mortalidad",
            PKG_SIGMA_AQUA.fn_crecimiento_lote(l.ID_LOTE)     AS "crecimientoPct"
       FROM LOTE l
       JOIN ESPECIE e ON e.ID_ESPECIE = l.ID_ESPECIE
      WHERE l.ID_CENTRO = :id
      ORDER BY l.ID_LOTE`,
    { id },
  );

  // Últimos 5 pesos por lote, en orden cronológico (mismo criterio que el VARRAY t_pesos_muestreo).
  const muestreos = await consultar(
    `SELECT "loteId", "peso"
       FROM (SELECT m.ID_LOTE AS "loteId", m.PESO_PROMEDIO_MUES AS "peso", m.FECHA_MUES, m.ID_MUESTREO,
                    ROW_NUMBER() OVER (PARTITION BY m.ID_LOTE ORDER BY m.FECHA_MUES DESC, m.ID_MUESTREO DESC) AS rn
               FROM MUESTREO m
               JOIN LOTE l ON l.ID_LOTE = m.ID_LOTE
              WHERE l.ID_CENTRO = :id AND m.PESO_PROMEDIO_MUES IS NOT NULL)
      WHERE rn <= 5
      ORDER BY "loteId", FECHA_MUES, ID_MUESTREO`,
    { id },
  );

  const conPorcentaje = lotes.map((l) => {
    const mortalidadPct = l.cantidadInicial ? Number(((l.mortalidad / l.cantidadInicial) * 100).toFixed(1)) : 0;
    const crecimientoPct = l.crecimientoPct == null ? null : Number(l.crecimientoPct.toFixed(2));
    return {
      ...l, mortalidadPct, crecimientoPct,
      pesos: muestreos.filter((m) => m.loteId === l.id).map((m) => m.peso),
      // Mismo umbral que sp_reporte_crecimiento.
      requiereAtencion: l.estado === 'ACTIVO' && (mortalidadPct > 5 || (crecimientoPct ?? 0) < 0),
    };
  });

  return {
    origen: 'CENTRO_CULTIVO, LOTE + PKG_SIGMA_AQUA.fn_biomasa_lote / fn_densidad_centro / fn_crecimiento_lote',
    centro: {
      ...resumenCentro(c),
      ubicacion: c.ubicacion, volumenM3: c.volumenM3, tipoAgua: c.tipoAgua,
      profundidadM: c.profundidadM, fechaInicio: c.fechaInicio,
      biomasaTotalKg: conPorcentaje.filter((l) => l.estado === 'ACTIVO').reduce((s, l) => s + l.biomasaKg, 0),
    },
    lotes: conPorcentaje,
  };
}

// Resultado de sp_auditar_centro según la excepción que propagó (o ninguna).
function resultadoAuditoria(error) {
  if (!error) return 'CUMPLE NORMATIVA';
  if (error.errorNum === 20001) return 'EXCESO DE BIOMASA (RN-001)';
  if (error.errorNum === 20002) return 'ZONA RESTRINGIDA (RN-002)';
  if (error.errorNum === 1476) return 'ERROR: CENTRO CON VOLUMEN 0 m3';
  return `ERROR ORA-${String(error.errorNum).padStart(5, '0')}`;
}

// Ejecuta PKG_SIGMA_AQUA.sp_auditar_centro(:id) y devuelve el resultado y lo que imprimió.
export async function auditarCentro(id) {
  const [c] = await consultar(`${SQL_CENTROS} WHERE c.ID_CENTRO = :id`, { id });
  if (!c) return null;
  const { lineas, error } = await conConexion((cx) =>
    ejecutarConSalida(cx, 'BEGIN PKG_SIGMA_AQUA.sp_auditar_centro(:id); END;', { id }),
  );
  const r = resumenCentro(c);
  return {
    origen: 'PKG_SIGMA_AQUA.sp_auditar_centro', ejecutadoEn: new Date().toISOString(),
    centro: c.nombre, densidadKgM3: r.densidadKgM3, densidadMaxKgM3: r.densidadMaxKgM3,
    estadoOperativo: resultadoAuditoria(error),
    salida: lineas.filter(Boolean),
  };
}
