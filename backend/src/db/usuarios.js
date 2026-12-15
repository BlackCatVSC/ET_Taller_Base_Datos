// Punto único de acceso a datos de usuarios.
// Las rutas SOLO importan desde aquí; nunca desde mock/ ni oracle.js.
//
// TODO (equipo BD): implementar ./oracle.js con la misma interfaz que ./mock/usuarios.js
//   buscarPorEmail(email) -> { id, email, rol, estado, intentos, ... } | null
//   claveCorrecta(usuario, clave) -> boolean
//   registrarIntentoFallido(usuario) -> usuario   (el trigger de BD bloquea al 3er intento)
//   reiniciarIntentos(usuario)
import { USE_MOCK } from '../env.js';

const modulo = USE_MOCK
  ? await import('./mock/usuarios.js')
  : await import('./oracle.js');

export const { buscarPorEmail, claveCorrecta, registrarIntentoFallido, reiniciarIntentos, MAX_INTENTOS } = modulo;
