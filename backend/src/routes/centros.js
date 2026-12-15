import { Router } from 'express';
import { requiereSesion, requiereRol } from '../security.js';
import { listarCentros, detalleCentro, auditarCentro } from '../db/centros.js';

const router = Router();
router.use(requiereSesion);

const asinc = (fn) => (req, res, next) => fn(req, res).catch(next);

// Valida que :id sea un entero positivo.
function idValido(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Identificador de centro inválido.' });
    return null;
  }
  return id;
}

router.get('/', asinc(async (_req, res) => res.json(await listarCentros())));

router.get('/:id', asinc(async (req, res) => {
  const id = idValido(req, res);
  if (id === null) return;
  const detalle = await detalleCentro(id);
  if (!detalle) return res.status(404).json({ error: 'Centro no encontrado.' });
  res.json(detalle);
}));

// Solo el Administrador puede auditar un centro.
router.post('/:id/auditar', requiereRol('Administrador'), asinc(async (req, res) => {
  const id = idValido(req, res);
  if (id === null) return;
  const resultado = await auditarCentro(id);
  if (!resultado) return res.status(404).json({ error: 'Centro no encontrado.' });
  res.json(resultado);
}));

export default router;
