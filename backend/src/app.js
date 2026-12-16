import express from 'express';
import cors from 'cors';
import authRouter from './routes/auth.js';
import dashboardRouter from './routes/dashboard.js';
import centrosRouter from './routes/centros.js';
import alertasRouter from './routes/alertas.js';
import monitoreoRouter from './routes/monitoreo.js';
import bitacoraRouter from './routes/bitacora.js';

export const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/salud', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', authRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/centros', centrosRouter);
app.use('/api/alertas', alertasRouter);
app.use('/api/monitoreo', monitoreoRouter);
app.use('/api/bitacora', bitacoraRouter);

// Cualquier error inesperado: 500 sin detalles internos.
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error(err);
  // Errores preparados para el usuario (p. ej. «falta MONGODB_URI») se muestran tal cual.
  if (err.visible) return res.status(err.status ?? 500).json({ error: err.message });
  res.status(500).json({ error: 'Error interno del servidor.' });
});
