import { GRAVEDADES, TIPOS } from './esquema.js';

const texto = (v) => (typeof v === 'string' ? v.trim() : '');
const FECHA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

function fechaValida(f) {
  if (!FECHA.test(f)) return false;
  const [d, h] = f.split('T');
  const [a, m, dia] = d.split('-').map(Number);
  const [hh, mm] = h.split(':').map(Number);
  const x = new Date(Date.UTC(a, m - 1, dia, hh, mm));
  return x.getUTCFullYear() === a && x.getUTCMonth() === m - 1 && x.getUTCDate() === dia && hh < 24 && mm < 60;
}

// Valida y limpia el cuerpo de una solicitud. Devuelve { error } o { valor } (solo campos conocidos).
export function validarIncidente(cuerpo) {
  const b = cuerpo && typeof cuerpo === 'object' ? cuerpo : {};

  const tipo = texto(b.tipo);
  if (!TIPOS[tipo]) return { error: 'Tipo de incidente inválido.' };

  const centro = texto(b.centro);
  if (!centro || centro.length > 100) return { error: 'Indica el centro (máx. 100 caracteres).' };

  const tanque = texto(b.tanque);
  if (tanque.length > 100) return { error: 'El nombre del tanque es demasiado largo.' };

  const fecha = texto(b.fecha);
  if (!fechaValida(fecha)) return { error: 'Fecha inválida (formato AAAA-MM-DDTHH:MM).' };

  const gravedad = texto(b.gravedad);
  if (!GRAVEDADES.includes(gravedad)) return { error: 'Gravedad inválida.' };

  const descripcion = texto(b.descripcion);
  if (descripcion.length < 5 || descripcion.length > 1000) return { error: 'La descripción debe tener entre 5 y 1000 caracteres.' };

  const lista = (v, max, maxLargo, nombre) => {
    if (v === undefined) return { valor: [] };
    if (!Array.isArray(v) || v.length > max) return { error: `${nombre}: máximo ${max} elementos.` };
    const limpio = v.map(texto).filter(Boolean);
    if (limpio.some((x) => x.length > maxLargo)) return { error: `${nombre}: cada elemento admite hasta ${maxLargo} caracteres.` };
    return { valor: [...new Set(limpio)] };
  };
  const etiquetas = lista(b.etiquetas, 10, 30, 'Etiquetas');
  if (etiquetas.error) return etiquetas;
  const acciones = lista(b.acciones, 10, 200, 'Acciones');
  if (acciones.error) return acciones;

  // Detalles: solo los campos definidos para el tipo; los demás se descartan.
  const detalles = {};
  const entrada = b.detalles && typeof b.detalles === 'object' ? b.detalles : {};
  for (const c of TIPOS[tipo].campos) {
    const v = entrada[c.clave];
    if (v === undefined || v === null || v === '') continue;
    if (c.tipo === 'numero') {
      const n = Number(v);
      if (!Number.isFinite(n) || n < 0) return { error: `${c.etiqueta}: debe ser un número mayor o igual a 0.` };
      detalles[c.clave] = n;
    } else {
      const t = texto(String(v));
      if (t.length > 200) return { error: `${c.etiqueta}: máximo 200 caracteres.` };
      if (t) detalles[c.clave] = t;
    }
  }

  let alertaId;
  if (b.alertaId !== undefined && b.alertaId !== null && b.alertaId !== '') {
    alertaId = Number(b.alertaId);
    if (!Number.isInteger(alertaId) || alertaId <= 0) return { error: 'Identificador de alerta inválido.' };
  }

  const valor = { tipo, centro, fecha, gravedad, descripcion, etiquetas: etiquetas.valor, acciones: acciones.valor, detalles };
  if (tanque) valor.tanque = tanque;
  if (alertaId !== undefined) valor.alertaId = alertaId;
  return { valor };
}
