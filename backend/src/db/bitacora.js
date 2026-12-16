// Punto único de acceso a datos de la bitácora (colección MongoDB «bitacora»).
// TODO (equipo BD): implementar ./mongo-bitacora.js con las mismas funciones que ./mock/bitacora.js
//   listarIncidentes({ centro, tipo, gravedad, q }) -> { origen, total, datos }   (find + sort fecha desc)
//   crearIncidente(valor, autor)                    -> documento creado           (insertOne)
//   actualizarIncidente(id, valor)                  -> documento | null           (findOneAndUpdate)
//   eliminarIncidente(id)                           -> true | false               (deleteOne)
// "id" llega validado como ObjectId (24 caracteres hexadecimales); "valor" ya viene validado y limpio
// por src/bitacora/validacion.js, y el esquema por tipo está en src/bitacora/esquema.js.
import { USE_MOCK_BITACORA } from '../env.js';

const modulo = USE_MOCK_BITACORA
  ? await import('./mock/bitacora.js')
  : await import('./mongo-bitacora.js');

export const { listarIncidentes, crearIncidente, actualizarIncidente, eliminarIncidente } = modulo;
