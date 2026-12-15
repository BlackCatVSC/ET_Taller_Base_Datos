// Datos SIMULADOS del dashboard (sin Oracle). Misma interfaz que tendrá oracle-dashboard.js.
// Reutiliza los mocks de centros y alertas para que toda la app muestre cifras coherentes.
import { listarCentros, detalleCentro } from './centros.js';
import { listarAlertas, totalPendientes } from './alertas.js';

import { listarTanques, resumenStaging } from './monitoreo.js';

export async function resumen() {
  const { datos: centros } = await listarCentros();
  const activos = centros.filter((c) => c.estado === 'ACTIVO');
  const detalles = await Promise.all(activos.map((c) => detalleCentro(c.id)));
  const biomasaKg = detalles.reduce((s, d) => s + d.centro.biomasaTotalKg, 0);

  return {
    centrosActivos: { valor: activos.length, origen: 'PKG_SIGMA_AQUA.fn_total_centros_activos' },
    biomasaTotalTon: { valor: Math.round(biomasaKg / 100) / 10, origen: 'PKG_SIGMA_AQUA.fn_biomasa_total_empresa' },
    alertasPendientes: { valor: await totalPendientes(), origen: 'PKG_MONITOREO_AGUA.fn_total_alertas_pendientes' },
    lecturasPendientes: { valor: (await resumenStaging()).total, origen: 'MEDICIONES_STAGING (conteo de lecturas pendientes)' },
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
      .map((c) => ({
        id: c.id, nombre: c.nombre, zona: c.zona, lotes: c.lotesActivos,
        densidad: c.densidadKgM3, estado: c.estadoOperativo,
      })),
  };
}

// En Oracle: ejecutar sp_auditar_todos y devolver el resultado.
export async function ejecutarAuditoria() {
  const { datos } = await auditoriaCentros();
  return { ejecutadoEn: new Date().toISOString(), centrosAuditados: datos.length, origen: 'PKG_SIGMA_AQUA.sp_auditar_todos' };
}
