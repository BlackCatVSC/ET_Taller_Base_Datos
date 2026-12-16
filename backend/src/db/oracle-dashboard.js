// Dashboard en Oracle. Misma interfaz que ./mock/dashboard.js.
// Las cifras salen de las funciones de PKG_SIGMA_AQUA y PKG_MONITOREO_AGUA.
import { consultar, conConexion, ejecutarConSalida } from './oracle/conexion.js';
import { listarCentros } from './oracle-centros.js';
import { listarAlertas } from './oracle-alertas.js';
import { listarTanques } from './oracle-monitoreo.js';

export async function resumen() {
  const [r] = await consultar(
    `SELECT PKG_SIGMA_AQUA.fn_total_centros_activos AS "centros",
            (SELECT NVL(SUM(PKG_SIGMA_AQUA.fn_biomasa_total_empresa(e.ID_EMPRESA)), 0) FROM EMPRESA e) AS "biomasaKg",
            PKG_MONITOREO_AGUA.fn_total_alertas_pendientes AS "alertas",
            (SELECT COUNT(*) FROM MEDICIONES_STAGING
              WHERE NVL(ESTADO_PROCESO, 'PENDIENTE') <> 'PROCESADO') AS "lecturas"
       FROM DUAL`,
  );
  return {
    centrosActivos: { valor: r.centros, origen: 'PKG_SIGMA_AQUA.fn_total_centros_activos' },
    biomasaTotalTon: { valor: Math.round(r.biomasaKg / 100) / 10, origen: 'PKG_SIGMA_AQUA.fn_biomasa_total_empresa' },
    alertasPendientes: { valor: r.alertas, origen: 'PKG_MONITOREO_AGUA.fn_total_alertas_pendientes' },
    lecturasPendientes: { valor: r.lecturas, origen: 'MEDICIONES_STAGING (conteo de lecturas pendientes)' },
  };
}

export async function icaPorTanque() {
  const { datos } = await listarTanques();
  return { origen: 'PKG_MONITOREO_AGUA.fn_calcular_ica', datos: datos.map((t) => ({ tanque: t.nombre, valor: t.ica })) };
}

export async function alertasRecientes() {
  const { origen, datos } = await listarAlertas();
  return { origen, datos: datos.filter((a) => a.estado === 'PENDIENTE').slice(0, 5) };
}

export async function auditoriaCentros() {
  const { datos } = await listarCentros();
  return {
    origen: 'PKG_SIGMA_AQUA.sp_auditar_todos (cursores)',
    datos: datos
      .filter((c) => c.estado === 'ACTIVO')
      .map((c) => ({ id: c.id, nombre: c.nombre, zona: c.zona, lotes: c.lotesActivos, densidad: c.densidadKgM3, estado: c.estadoOperativo })),
  };
}

// Ejecuta PKG_SIGMA_AQUA.sp_auditar_todos y devuelve lo que imprimió.
// El procedimiento aísla cada centro (un error no detiene el resto), así que no propaga excepciones.
export async function ejecutarAuditoria() {
  const { lineas, error } = await conConexion((c) => ejecutarConSalida(c, 'BEGIN PKG_SIGMA_AQUA.sp_auditar_todos; END;'));
  if (error) throw error;
  const contar = (texto) => Number(lineas.find((l) => l.includes(texto))?.split(':').pop().trim() ?? 0);
  const ok = contar('Centros que cumplen');
  const observados = contar('Centros con observaciones');
  return {
    ejecutadoEn: new Date().toISOString(),
    centrosAuditados: ok + observados,
    centrosQueCumplen: ok,
    centrosConObservaciones: observados,
    origen: 'PKG_SIGMA_AQUA.sp_auditar_todos',
    salida: lineas.filter(Boolean),
  };
}
