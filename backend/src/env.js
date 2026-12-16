import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Carga backend/.env si existe (sin dependencias externas).
const ruta = fileURLToPath(new URL('../.env', import.meta.url));
if (existsSync(ruta)) {
  for (const linea of readFileSync(ruta, 'utf8').split(/\r?\n/)) {
    const m = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2];
  }
}

export const PORT = Number(process.env.PORT || 3001);
export const JWT_SECRET = process.env.JWT_SECRET || 'clave-solo-desarrollo-no-usar-en-produccion';
export const USE_MOCK = (process.env.USE_MOCK ?? 'true') !== 'false';

// Oracle (solo con USE_MOCK=false). Conexion en modo thin: no requiere Oracle Client.
export const ORACLE = {
  user: process.env.ORACLE_USER ?? '',
  password: process.env.ORACLE_PASSWORD ?? '',
  connectString: process.env.ORACLE_CONNECT_STRING || 'localhost:1521/XEPDB1',
};

// MongoDB (solo con USE_MOCK=false): coleccion «bitacora».
export const MONGO = {
  uri: process.env.MONGODB_URI ?? '',
  db: process.env.MONGODB_DB || 'sigma_aqua',
};
