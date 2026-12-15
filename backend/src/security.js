import jwt from 'jsonwebtoken';
import { JWT_SECRET } from './env.js';

// Exige "Authorization: Bearer <token>" válido. Deja el usuario en req.usuario.
export function requiereSesion(req, res, next) {
  const cabecera = req.headers.authorization ?? '';
  const token = cabecera.startsWith('Bearer ') ? cabecera.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Sesión requerida.' });
  try {
    const datos = jwt.verify(token, JWT_SECRET);
    req.usuario = { id: datos.sub, rol: datos.rol, email: datos.email };
    next();
  } catch {
    res.status(401).json({ error: 'Sesión inválida o expirada.' });
  }
}

// Exige que el rol del usuario esté en la lista.
export const requiereRol = (...roles) => (req, res, next) =>
  roles.includes(req.usuario?.rol) ? next() : res.status(403).json({ error: 'No tienes permiso para esta acción.' });
