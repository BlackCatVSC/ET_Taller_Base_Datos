// Usuarios en Oracle (tabla USUARIO + ROL). Misma interfaz que ./mock/usuarios.js.
// El bloqueo al 3er intento lo hace el TRIGGER trg_bloqueo_usuario (SQL/05_App/usuarios_login.sql):
// la aplicación solo suma el intento y lee el estado que dejó el trigger.
import { scryptSync, timingSafeEqual } from 'node:crypto';
import { consultar, conConexion, oracledb } from './oracle/conexion.js';

export const MAX_INTENTOS = 3;

const SQL_USUARIO = `
  SELECT u.ID_USUARIO                  AS "id",
         LOWER(u.EMAIL_USU)            AS "email",
         r.NOMBRE_ROL                  AS "rol",
         u.PASSWORD_HASH_USU           AS "hash",
         NVL(u.ESTADO_USU, 'ACTIVO')   AS "estado",
         u.INTENTOS_FALLIDOS_USU       AS "intentos"
    FROM USUARIO u
    JOIN ROL r ON r.ID_ROL = u.ID_ROL`;

export async function buscarPorEmail(email) {
  const filas = await consultar(`${SQL_USUARIO} WHERE LOWER(u.EMAIL_USU) = :email`, {
    email: String(email).toLowerCase().trim(),
  });
  return filas[0] ?? null;
}

// El hash se guarda como "scrypt$<sal base64>$<hash base64>".
export function claveCorrecta(usuario, claveIngresada) {
  const [algoritmo, sal, hash] = String(usuario.hash ?? '').split('$');
  if (algoritmo !== 'scrypt' || !sal || !hash) return false;
  const esperado = Buffer.from(hash, 'base64');
  const calculado = scryptSync(String(claveIngresada), Buffer.from(sal, 'base64'), esperado.length);
  return timingSafeEqual(esperado, calculado);
}

// Suma un intento fallido. Si llega a 3, trg_bloqueo_usuario cambia ESTADO_USU a BLOQUEADO.
export async function registrarIntentoFallido(usuario) {
  return conConexion(async (c) => {
    const r = await c.execute(
      `UPDATE USUARIO
          SET INTENTOS_FALLIDOS_USU = INTENTOS_FALLIDOS_USU + 1
        WHERE ID_USUARIO = :id
    RETURNING ESTADO_USU, INTENTOS_FALLIDOS_USU INTO :estado, :intentos`,
      {
        id: usuario.id,
        estado: { dir: oracledb.BIND_OUT, type: oracledb.STRING, maxSize: 20 },
        intentos: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
      },
      { autoCommit: true },
    );
    usuario.estado = r.outBinds.estado[0];
    usuario.intentos = r.outBinds.intentos[0];
    return usuario;
  });
}

export async function reiniciarIntentos(usuario) {
  await conConexion((c) =>
    c.execute(
      `UPDATE USUARIO
          SET INTENTOS_FALLIDOS_USU = 0, FECHA_ULTIMO_ACCESO_USU = SYSDATE
        WHERE ID_USUARIO = :id`,
      { id: usuario.id },
      { autoCommit: true },
    ),
  );
  usuario.intentos = 0;
}
