// Usuarios SIMULADOS (solo para desarrollo sin Oracle).
// Imita la tabla USUARIO: EMAIL_USU, PASSWORD_HASH_USU, ESTADO_USU, ID_ROL.
// Credenciales de prueba: ver README.md.
import { scryptSync, timingSafeEqual } from 'node:crypto';

const SAL = 'sigma-aqua-mock';
const hash = (clave) => scryptSync(clave, SAL, 32);

export const MAX_INTENTOS = 3;

const usuarios = [
  { id: 1, email: 'admin@sigma-aqua.cl', rol: 'Administrador', clave: hash('Admin123!'), estado: 'ACTIVO', intentos: 0 },
  { id: 2, email: 'operador@sigma-aqua.cl', rol: 'Operador', clave: hash('Operador123!'), estado: 'ACTIVO', intentos: 0 },
];

export function buscarPorEmail(email) {
  return usuarios.find((u) => u.email === String(email).toLowerCase().trim()) ?? null;
}

export function claveCorrecta(usuario, claveIngresada) {
  return timingSafeEqual(usuario.clave, hash(String(claveIngresada)));
}

// En Oracle esto lo hace un TRIGGER sobre la tabla de intentos de login.
export function registrarIntentoFallido(usuario) {
  usuario.intentos += 1;
  if (usuario.intentos >= MAX_INTENTOS) usuario.estado = 'BLOQUEADO';
  return usuario;
}

export function reiniciarIntentos(usuario) {
  usuario.intentos = 0;
}
