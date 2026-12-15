// Punto único de acceso a datos de alertas.
// TODO (equipo BD): implementar ./oracle-alertas.js con las mismas funciones que ./mock/alertas.js
//   listarAlertas(), totalPendientes() (PKG_MONITOREO_AGUA.fn_total_alertas_pendientes),
//   atenderAlerta(id) -> null si no existe | { alerta, yaAtendida }
import { USE_MOCK } from '../env.js';

const modulo = USE_MOCK
  ? await import('./mock/alertas.js')
  : await import('./oracle-alertas.js');

export const { listarAlertas, totalPendientes, atenderAlerta } = modulo;
