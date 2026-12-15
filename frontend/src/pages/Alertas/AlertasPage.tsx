import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError, EVENTO_ALERTAS, atenderAlerta, getAlertasTodas, type AlertaDetalle } from '../../api';
import './alertas.css';

type FiltroEstado = 'PENDIENTE' | 'ATENDIDA' | '';

export default function AlertasPage() {
  const [alertas, setAlertas] = useState<AlertaDetalle[] | null>(null);
  const [origen, setOrigen] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null);
  const [procesando, setProcesando] = useState<number | null>(null);

  const [estado, setEstado] = useState<FiltroEstado>('PENDIENTE');
  const [severidad, setSeveridad] = useState('');
  const [centro, setCentro] = useState('');

  const cargar = useCallback(async () => {
    try {
      const r = await getAlertasTodas();
      setAlertas(r.datos);
      setOrigen(r.origen);
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudieron cargar las alertas.');
    }
  }, []);

  useEffect(() => { void cargar(); }, [cargar]);

  const centros = useMemo(() => [...new Set((alertas ?? []).map((a) => a.centro))].sort(), [alertas]);

  const filtradas = useMemo(
    () => (alertas ?? []).filter(
      (a) => (!estado || a.estado === estado) && (!severidad || a.severidad === severidad) && (!centro || a.centro === centro),
    ),
    [alertas, estado, severidad, centro],
  );

  const pendientes = (alertas ?? []).filter((a) => a.estado === 'PENDIENTE');
  const altas = pendientes.filter((a) => a.severidad === 'ALTA').length;

  async function atender(a: AlertaDetalle) {
    setProcesando(a.id);
    setAviso(null);
    try {
      await atenderAlerta(a.id);
      setAviso({ tipo: 'ok', texto: `Alerta #${a.id} marcada como atendida.` });
      window.dispatchEvent(new Event(EVENTO_ALERTAS));
    } catch (e) {
      setAviso({ tipo: 'error', texto: e instanceof ApiError ? e.message : 'No se pudo atender la alerta.' });
    } finally {
      setProcesando(null);
      await cargar();
    }
  }

  if (error) return <div className="tarjeta" role="alert" style={{ color: 'var(--error)' }}>{error}</div>;
  if (!alertas) return <p style={{ color: 'var(--gris)' }}>Cargando alertas…</p>;

  return (
    <div className="pagina">
      <div className="centros__cab">
        <h1 className="pagina__titulo">Alertas</h1>
        <span className="origen">⚙ {origen}</span>
      </div>

      <section className="al__resumen">
        <article className="tarjeta al__stat al__stat--naranjo">
          <span>Pendientes</span><strong>{pendientes.length}</strong>
        </article>
        <article className="tarjeta al__stat al__stat--naranjo">
          <span>Altas pendientes</span><strong>{altas}</strong>
        </article>
        <article className="tarjeta al__stat">
          <span>Atendidas</span><strong>{alertas.length - pendientes.length}</strong>
        </article>
      </section>

      <div className="tarjeta centros__filtros">
        <select value={estado} onChange={(e) => setEstado(e.target.value as FiltroEstado)} aria-label="Filtrar por estado">
          <option value="">Todos los estados</option>
          <option value="PENDIENTE">Pendientes</option>
          <option value="ATENDIDA">Atendidas</option>
        </select>
        <select value={severidad} onChange={(e) => setSeveridad(e.target.value)} aria-label="Filtrar por severidad">
          <option value="">Todas las severidades</option>
          <option value="ALTA">Alta</option>
          <option value="MEDIA">Media</option>
          <option value="BAJA">Baja</option>
        </select>
        <select value={centro} onChange={(e) => setCentro(e.target.value)} aria-label="Filtrar por centro">
          <option value="">Todos los centros</option>
          {centros.map((c) => <option key={c}>{c}</option>)}
        </select>
        <span className="centros__conteo">{filtradas.length} de {alertas.length}</span>
      </div>

      {aviso && (
        <div className={aviso.tipo === 'ok' ? 'dash__mensaje' : 'login__alerta'} role="status" style={{ marginBottom: 12 }}>
          {aviso.texto}
        </div>
      )}

      {filtradas.length === 0 ? (
        <div className="tarjeta" style={{ textAlign: 'center', color: 'var(--gris)', padding: 32 }}>
          {estado === 'PENDIENTE' && !severidad && !centro ? '¡Sin alertas pendientes! 🎉' : 'Ninguna alerta coincide con el filtro.'}
        </div>
      ) : (
        <ul className="al__lista">
          {filtradas.map((a) => (
            <li key={a.id} className={`tarjeta al__item al__item--${a.severidad.toLowerCase()} ${a.estado === 'ATENDIDA' ? 'al__item--hecha' : ''}`}>
              <div className="al__cab">
                <span className={`sev sev--${a.severidad.toLowerCase()}`}>{a.severidad}</span>
                <strong>{a.sensor}: {a.valor} {a.unidad}</strong>
                <span className="al__rango">rango permitido {a.valorMin} – {a.valorMax}</span>
                <span className={`estado ${a.estado === 'PENDIENTE' ? 'estado--advertencia' : 'estado--ok'}`}>{a.estado}</span>
              </div>
              <small className="al__meta">#{a.id} · {a.centro} · Tanque {a.tanque} · {a.fecha}</small>
              <div className="al__pie">
                <span className="al__accion">→ Acción sugerida: {a.accion}</span>
                {a.estado === 'PENDIENTE' && (
                  <button className="boton-naranjo" onClick={() => void atender(a)} disabled={procesando === a.id}>
                    {procesando === a.id ? 'Guardando…' : 'Marcar como atendida'}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
