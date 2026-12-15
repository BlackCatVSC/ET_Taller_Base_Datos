import { useMemo, useState, type FormEvent } from 'react';
import type { Gravedad, Incidente, IncidenteEntrada, TipoIncidente } from '../../api';

type Props = {
  inicial: Incidente | null;
  tipos: TipoIncidente[];
  gravedades: Gravedad[];
  centros: string[];
  tanques: { nombre: string; centro: string }[];
  guardando: boolean;
  error: string | null;
  onGuardar: (d: IncidenteEntrada) => void;
  onCancelar: () => void;
};

function ahoraLocal(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export default function FormularioIncidente({ inicial, tipos, gravedades, centros, tanques, guardando, error, onGuardar, onCancelar }: Props) {
  const [tipo, setTipo] = useState(inicial?.tipo ?? tipos[0]?.clave ?? 'OTRO');
  const [centro, setCentro] = useState(inicial?.centro ?? '');
  const [tanque, setTanque] = useState(inicial?.tanque ?? '');
  const [fecha, setFecha] = useState(inicial?.fecha ?? ahoraLocal());
  const [gravedad, setGravedad] = useState<Gravedad>(inicial?.gravedad ?? 'MEDIA');
  const [descripcion, setDescripcion] = useState(inicial?.descripcion ?? '');
  const [etiquetas, setEtiquetas] = useState((inicial?.etiquetas ?? []).join(', '));
  const [acciones, setAcciones] = useState((inicial?.acciones ?? []).join('\n'));
  const [alertaId, setAlertaId] = useState(inicial?.alertaId ? String(inicial.alertaId) : '');
  const [detalles, setDetalles] = useState<Record<string, string>>(
    Object.fromEntries(Object.entries(inicial?.detalles ?? {}).map(([k, v]) => [k, String(v)])),
  );
  const [errorLocal, setErrorLocal] = useState<string | null>(null);

  const tipoActual = tipos.find((t) => t.clave === tipo);
  const tanquesDelCentro = useMemo(() => tanques.filter((t) => t.centro === centro), [tanques, centro]);

  function enviar(e: FormEvent) {
    e.preventDefault();
    if (!centro) return setErrorLocal('Selecciona un centro.');
    if (descripcion.trim().length < 5) return setErrorLocal('La descripción debe tener al menos 5 caracteres.');
    setErrorLocal(null);

    const det: Record<string, string | number> = {};
    for (const c of tipoActual?.campos ?? []) {
      const v = (detalles[c.clave] ?? '').trim();
      if (v !== '') det[c.clave] = c.tipo === 'numero' ? Number(v) : v;
    }
    const datos: IncidenteEntrada = {
      tipo, centro, fecha, gravedad, descripcion: descripcion.trim(),
      etiquetas: etiquetas.split(',').map((s) => s.trim()).filter(Boolean),
      acciones: acciones.split('\n').map((s) => s.trim()).filter(Boolean),
      detalles: det,
    };
    if (tanque) datos.tanque = tanque;
    if (alertaId.trim()) datos.alertaId = Number(alertaId);
    onGuardar(datos);
  }

  return (
    <form className="tarjeta bit__form" onSubmit={enviar} noValidate>
      <h3 className="detalle__h">{inicial ? 'Editar registro' : 'Nuevo registro'}</h3>

      <div className="bit__grid">
        <label>Tipo de incidente
          <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
            {tipos.map((t) => <option key={t.clave} value={t.clave}>{t.etiqueta}</option>)}
          </select>
        </label>
        <label>Gravedad
          <select value={gravedad} onChange={(e) => setGravedad(e.target.value as Gravedad)}>
            {gravedades.map((g) => <option key={g}>{g}</option>)}
          </select>
        </label>
        <label>Centro
          <select value={centro} onChange={(e) => { setCentro(e.target.value); setTanque(''); setErrorLocal(null); }}>
            <option value="">Selecciona…</option>
            {centros.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label>Tanque (opcional)
          <select value={tanque} onChange={(e) => setTanque(e.target.value)} disabled={!centro}>
            <option value="">— ninguno —</option>
            {tanquesDelCentro.map((t) => <option key={t.nombre}>{t.nombre}</option>)}
          </select>
        </label>
        <label>Fecha y hora
          <input type="datetime-local" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </label>
        <label>Alerta relacionada (Oracle, opcional)
          <input type="number" min="1" placeholder="N° de alerta" value={alertaId} onChange={(e) => setAlertaId(e.target.value)} />
        </label>
      </div>

      {tipoActual && tipoActual.campos.length > 0 && (
        <fieldset className="bit__detalles">
          <legend>Campos propios de «{tipoActual.etiqueta}»</legend>
          <div className="bit__grid">
            {tipoActual.campos.map((c) => (
              <label key={c.clave}>{c.etiqueta}
                <input
                  type={c.tipo === 'numero' ? 'number' : 'text'}
                  min={c.tipo === 'numero' ? 0 : undefined}
                  step={c.tipo === 'numero' ? 'any' : undefined}
                  value={detalles[c.clave] ?? ''}
                  onChange={(e) => setDetalles({ ...detalles, [c.clave]: e.target.value })}
                />
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <label>Descripción
        <textarea rows={3} maxLength={1000} value={descripcion} onChange={(e) => { setDescripcion(e.target.value); setErrorLocal(null); }} />
      </label>
      <div className="bit__grid">
        <label>Etiquetas (separadas por coma)
          <input type="text" value={etiquetas} onChange={(e) => setEtiquetas(e.target.value)} placeholder="red, escape" />
        </label>
        <label>Acciones tomadas (una por línea)
          <textarea rows={2} value={acciones} onChange={(e) => setAcciones(e.target.value)} />
        </label>
      </div>

      {(errorLocal || error) && <div className="login__alerta" role="alert">{errorLocal ?? error}</div>}

      <div className="bit__botones">
        <button type="button" className="mon__secundario" style={{ width: 'auto', margin: 0, padding: '10px 18px' }} onClick={onCancelar} disabled={guardando}>
          Cancelar
        </button>
        <button type="submit" className="boton-naranjo" disabled={guardando}>
          {guardando ? 'Guardando…' : inicial ? 'Guardar cambios' : 'Crear registro'}
        </button>
      </div>
    </form>
  );
}
