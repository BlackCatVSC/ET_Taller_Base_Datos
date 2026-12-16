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
// Permite usar MongoDB real con Oracle simulado (o al revés). Si no se define, sigue a USE_MOCK.
export const USE_MOCK_BITACORA = process.env.USE_MOCK_BITACORA ? process.env.USE_MOCK_BITACORA !== 'false' : USE_MOCK;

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
  // Opcional: servidores DNS para resolver el registro SRV de "mongodb+srv://" (p. ej. 8.8.8.8,1.1.1.1).
  // Útil cuando Node no logra usar el DNS del sistema (error "querySrv ECONNREFUSED").
  dns: (process.env.MONGODB_DNS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
};
