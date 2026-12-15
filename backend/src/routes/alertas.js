import { Router } from 'express';
import { requiereSesion, requiereRol } from '../security.js';
import { listarAlertas, atenderAlerta } from '../db/alertas.js';

const router = Router();
router.use(requiereSesion);

const asinc = (fn) => (req, res, next) => fn(req, res).catch(next);

router.get('/', asinc(async (_req, res) => res.json(await listarAlertas())));

// Administrador y Operador pueden atender una alerta.
router.post('/:id/atender', requiereRol('Administrador', 'Operador'), asinc(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Identificador de alerta inválido.' });

  const r = await atenderAlerta(id);
  if (!r) return res.status(404).json({ error: 'Alerta no encontrada.' });
  if (r.yaAtendida) return res.status(409).json({ error: 'La alerta ya estaba atendida.' });
  res.json({ alerta: r.alerta });
}));

export default router;
