// Punto único de acceso a datos de centros.
// TODO (equipo BD): implementar ./oracle-centros.js con las mismas funciones que ./mock/centros.js
//   listarCentros(), detalleCentro(id) -> null si no existe, auditarCentro(id) -> null si no existe
import { USE_MOCK } from '../env.js';

const modulo = USE_MOCK
  ? await import('./mock/centros.js')
  : await import('./oracle-centros.js');

export const { listarCentros, detalleCentro, auditarCentro } = modulo;
