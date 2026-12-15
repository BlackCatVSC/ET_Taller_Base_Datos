// Punto único de acceso a datos del dashboard.
// TODO (equipo BD): implementar ./oracle-dashboard.js con las mismas funciones que ./mock/dashboard.js
//   resumen(), icaPorTanque(), alertasRecientes(), auditoriaCentros(), ejecutarAuditoria()
import { USE_MOCK } from '../env.js';

const modulo = USE_MOCK
  ? await import('./mock/dashboard.js')
  : await import('./oracle-dashboard.js');

export const { resumen, icaPorTanque, alertasRecientes, auditoriaCentros, ejecutarAuditoria } = modulo;
