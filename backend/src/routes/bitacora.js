import { Router } from 'express';
import { requiereSesion, requiereRol } from '../security.js';
import { catalogoTipos, GRAVEDADES, TIPOS } from '../bitacora/esquema.js';
import { validarIncidente } from '../bitacora/validacion.js';
import { listarIncidentes, crearIncidente, actualizarIncidente, eliminarIncidente } from '../db/bitacora.js';

const router = Router();
router.use(requiereSesion);

const asinc = (fn) => (req, res, next) => fn(req, res).catch(next);
const ID_OBJETO = /^[a-f0-9]{24}$/i;

function idValido(req, res) {
  if (!ID_OBJETO.test(req.params.id)) {
    res.status(400).json({ error: 'Identificador de registro inválido.' });
    return null;
  }
  return req.params.id.toLowerCase();
}

// Catálogo de tipos y sus campos (el frontend arma el formulario con esto).
router.get('/tipos', (_req, res) => res.json({ gravedades: GRAVEDADES, tipos: catalogoTipos() }));

// READ: GET /api/bitacora?centro=&tipo=&gravedad=&q=
router.get('/', asinc(async (req, res) => {
  const { centro, tipo, gravedad, q } = req.query;
  const filtro = {};
  if (typeof centro === 'string' && centro) filtro.centro = centro.slice(0, 100);
  if (typeof tipo === 'string' && tipo) {
    if (!TIPOS[tipo]) return res.status(400).json({ error: 'Tipo de incidente inválido.' });
    filtro.tipo = tipo;
  }
  if (typeof gravedad === 'string' && gravedad) {
    if (!GRAVEDADES.includes(gravedad)) return res.status(400).json({ error: 'Gravedad inválida.' });
    filtro.gravedad = gravedad;
  }
  if (typeof q === 'string' && q) filtro.q = q.slice(0, 100);
  res.json(await listarIncidentes(filtro));
}));

const puedeEscribir = requiereRol('Administrador', 'Operador');
// El autor sale del token, nunca del cuerpo de la solicitud.
const autorDe = (req) => req.usuario.email ?? `usuario-${req.usuario.id}`;

// CREATE: POST /api/bitacora
router.post('/', puedeEscribir, asinc(async (req, res) => {
  const { error, valor } = validarIncidente(req.body);
  if (error) return res.status(400).json({ error });
  res.status(201).json({ incidente: await crearIncidente(valor, autorDe(req)) });
}));

// UPDATE: PUT /api/bitacora/:id
router.put('/:id', puedeEscribir, asinc(async (req, res) => {
  const id = idValido(req, res);
  if (id === null) return;
  const { error, valor } = validarIncidente(req.body);
  if (error) return res.status(400).json({ error });
  const doc = await actualizarIncidente(id, valor);
  if (!doc) return res.status(404).json({ error: 'Registro no encontrado.' });
  res.json({ incidente: doc });
}));

// DELETE: DELETE /api/bitacora/:id  (solo Administrador)
router.delete('/:id', requiereRol('Administrador'), asinc(async (req, res) => {
  const id = idValido(req, res);
  if (id === null) return;
  if (!(await eliminarIncidente(id))) return res.status(404).json({ error: 'Registro no encontrado.' });
  res.json({ ok: true });
}));

export default router;
