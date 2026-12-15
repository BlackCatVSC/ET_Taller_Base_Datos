import { Router } from 'express';
import { requiereSesion, requiereRol } from '../security.js';
import { listarTanques, resumenStaging, listarHistorial, procesarLecturasCentro, procesarTodo } from '../db/monitoreo.js';

const router = Router();
router.use(requiereSesion);

const asinc = (fn) => (req, res, next) => fn(req, res).catch(next);

router.get('/tanques', asinc(async (_req, res) => res.json(await listarTanques())));
router.get('/staging', asinc(async (_req, res) => res.json(await resumenStaging())));
router.get('/historial', asinc(async (_req, res) => res.json(await listarHistorial())));

// Fecha en formato AAAA-MM-DD y que exista en el calendario.
function fechaValida(texto) {
  if (typeof texto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const [a, m, dia] = texto.split('-').map(Number);
  const d = new Date(Date.UTC(a, m - 1, dia));
  return d.getUTCFullYear() === a && d.getUTCMonth() === m - 1 && d.getUTCDate() === dia;
}

const puedeProcesar = requiereRol('Administrador', 'Operador');

// POST /api/monitoreo/procesar  { centroId, fecha }
router.post('/procesar', puedeProcesar, asinc(async (req, res) => {
  const { centroId, fecha } = req.body ?? {};
  if (!Number.isInteger(centroId) || centroId <= 0) return res.status(400).json({ error: 'Centro inválido.' });
  if (!fechaValida(fecha)) return res.status(400).json({ error: 'Fecha inválida (usa AAAA-MM-DD).' });

  const r = await procesarLecturasCentro(centroId, fecha);
  if (!r) return res.status(404).json({ error: 'Centro no encontrado.' });
  res.json(r);
}));

// POST /api/monitoreo/procesar-todo
router.post('/procesar-todo', puedeProcesar, asinc(async (_req, res) => res.json(await procesarTodo())));

export default router;
