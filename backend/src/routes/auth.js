import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../env.js';
import {
  buscarPorEmail,
  claveCorrecta,
  registrarIntentoFallido,
  reiniciarIntentos,
  MAX_INTENTOS,
} from '../db/usuarios.js';

const router = Router();

// POST /api/auth/login  { email, password }
// Las funciones de db/usuarios.js pueden ser asíncronas (Oracle): todo se espera con await.
const asinc = (fn) => (req, res, next) => fn(req, res).catch(next);

router.post('/login', asinc(async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
    return res.status(400).json({ error: 'Ingresa correo y contraseña.' });
  }

  const usuario = await buscarPorEmail(email);
  // Mismo mensaje si el usuario no existe: no revela qué correos están registrados.
  if (!usuario) return res.status(401).json({ error: 'Correo o contraseña incorrectos.' });

  if (usuario.estado === 'BLOQUEADO') {
    return res.status(423).json({
      error: 'Cuenta bloqueada por demasiados intentos fallidos. Contacta a un administrador.',
      bloqueada: true,
    });
  }

  if (!(await claveCorrecta(usuario, password))) {
    await registrarIntentoFallido(usuario);
    if (usuario.estado === 'BLOQUEADO') {
      return res.status(423).json({
        error: 'Cuenta bloqueada por demasiados intentos fallidos. Contacta a un administrador.',
        bloqueada: true,
      });
    }
    return res.status(401).json({
      error: 'Correo o contraseña incorrectos.',
      intentosRestantes: MAX_INTENTOS - usuario.intentos,
    });
  }

  await reiniciarIntentos(usuario);
  const token = jwt.sign({ sub: usuario.id, rol: usuario.rol, email: usuario.email }, JWT_SECRET, { expiresIn: '12h' });
  res.json({ token, usuario: { id: usuario.id, email: usuario.email, rol: usuario.rol } });
}));

export default router;
