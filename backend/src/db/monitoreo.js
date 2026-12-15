// Punto único de acceso a datos de monitoreo.
// TODO (equipo BD): implementar ./oracle-monitoreo.js con las mismas funciones que ./mock/monitoreo.js
//   listarTanques()                 ULTIMAS_MEDICIONES + PKG_MONITOREO_AGUA.fn_calcular_ica
//   resumenStaging()                MEDICIONES_STAGING (conteo por centro)
//   listarHistorial()               HISTORIAL_MEDICIONES (últimas filas)
//   procesarLecturasCentro(centroId, 'YYYY-MM-DD')   PKG_MONITOREO_AGUA.sp_procesar_lecturas_masivas
//        -> null si el centro no existe | { totalProcesados, codigoError, mensaje? }
//        (p_total_procesados y p_codigo_error son los parámetros OUT del procedimiento)
//   procesarTodo()                  PKG_MONITOREO_AGUA.sp_procesar_todo
import { USE_MOCK } from '../env.js';

const modulo = USE_MOCK
  ? await import('./mock/monitoreo.js')
  : await import('./oracle-monitoreo.js');

export const { listarTanques, resumenStaging, listarHistorial, procesarLecturasCentro, procesarTodo } = modulo;
