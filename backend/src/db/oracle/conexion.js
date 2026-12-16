// Conexión a Oracle compartida por todos los módulos oracle-*.js.
// Usa un pool de conexiones (node-oracledb en modo thin: no necesita Oracle Client instalado).
import oracledb from 'oracledb';
import { ORACLE } from '../../env.js';

oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT; // filas como objetos { "alias": valor }

let pool = null;

async function obtenerPool() {
  if (!ORACLE.user || !ORACLE.password) {
    throw new Error('Faltan ORACLE_USER u ORACLE_PASSWORD en backend/.env');
  }
  pool ??= await oracledb.createPool({
    user: ORACLE.user,
    password: ORACLE.password,
    connectString: ORACLE.connectString,
    poolMin: 1,
    poolMax: 5,
  });
  return pool;
}

// Presta una conexión del pool a "fn" y la devuelve siempre, aunque haya error.
export async function conConexion(fn) {
  const conexion = await (await obtenerPool()).getConnection();
  try {
    return await fn(conexion);
  } finally {
    await conexion.close();
  }
}

// SELECT de una sola sentencia: devuelve las filas.
export async function consultar(sql, binds = {}) {
  return conConexion(async (c) => (await c.execute(sql, binds)).rows);
}

// Ejecuta un bloque PL/SQL y recoge lo que escribió con DBMS_OUTPUT.PUT_LINE.
// Si el bloque lanza una excepción, la devuelve en "error" (junto con la salida que alcanzó a imprimir).
export async function ejecutarConSalida(conexion, plsql, binds = {}) {
  await conexion.execute('BEGIN DBMS_OUTPUT.ENABLE(NULL); END;');
  let error = null;
  let outBinds;
  try {
    ({ outBinds } = await conexion.execute(plsql, binds));
  } catch (e) {
    error = e;
  }
  const lineas = [];
  for (;;) {
    const r = await conexion.execute('BEGIN DBMS_OUTPUT.GET_LINE(:linea, :estado); END;', {
      linea: { dir: oracledb.BIND_OUT, type: oracledb.STRING, maxSize: 32767 },
      estado: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
    });
    if (r.outBinds.estado !== 0) break;
    lineas.push((r.outBinds.linea ?? '').trimEnd());
  }
  return { lineas, error, outBinds };
}

// Cierra el pool al apagar el servidor.
export async function cerrarPool() {
  if (pool) await pool.close(5);
  pool = null;
}

export { oracledb };
