// Punto único de acceso a datos de centros.
// TODO (equipo BD): implementar ./oracle-centros.js con las mismas funciones que ./mock/centros.js
//   listarCentros(), detalleCentro(id) -> null si no existe, auditarCentro(id) -> null si no existe
//   Cada lote de detalleCentro incluye: pesos (MUESTREO, máx. 5, orden cronológico),
//   crecimientoPct (PKG_SIGMA_AQUA.fn_crecimiento_lote, null si hay menos de 2 muestreos) y
//   requiereAtencion (mortalidad > 5 % o crecimiento negativo, como sp_reporte_crecimiento).
import { USE_MOCK } from '../env.js';

const modulo = USE_MOCK
  ? await import('./mock/centros.js')
  : await import('./oracle-centros.js');

export const { listarCentros, detalleCentro, auditarCentro } = modulo;
