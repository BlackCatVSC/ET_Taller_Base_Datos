import { Router } from 'express';
import { requiereSesion, requiereRol } from '../security.js';
import { resumen, icaPorTanque, alertasRecientes, auditoriaCentros, ejecutarAuditoria } from '../db/dashboard.js';

const router = Router();
router.use(requiereSesion);

// Envoltorio para que un error async llegue al manejador de errores de Express 4.
const asinc = (fn) => (req, res, next) => fn(req, res).catch(next);

router.get('/resumen', asinc(async (_req, res) => res.json(await resumen())));
router.get('/ica', asinc(async (_req, res) => res.json(await icaPorTanque())));
router.get('/alertas', asinc(async (_req, res) => res.json(await alertasRecientes())));
router.get('/auditoria', asinc(async (_req, res) => res.json(await auditoriaCentros())));

// Solo el Administrador puede disparar la auditoría completa.
router.post('/auditoria/ejecutar', requiereRol('Administrador'), asinc(async (_req, res) => res.json(await ejecutarAuditoria())));

export default router;
