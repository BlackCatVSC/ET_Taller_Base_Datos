import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ApiError, auditarCentro, getCentro,
  type CentroDetalle, type Lote, type ResultadoAuditoriaCentro,
} from '../../api';
import { useAuth } from '../../AuthContext';
import './centros.css';

const nf = new Intl.NumberFormat('es-CL');
const SIN_DATO = '—'; // campo sin valor en la base (NULL)

export default function CentroDetallePage() {
  const { id } = useParams();
  const { sesion } = useAuth();
  const esAdmin = sesion?.usuario.rol === 'Administrador';

  const [datos, setDatos] = useState<{ origen: string; centro: CentroDetalle; lotes: Lote[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [auditando, setAuditando] = useState(false);
  const [resultado, setResultado] = useState<ResultadoAuditoriaCentro | null>(null);
  const [errorAuditoria, setErrorAuditoria] = useState<string | null>(null);

  useEffect(() => {
    const n = Number(id);
    if (!Number.isInteger(n) || n <= 0) { setError('Identificador de centro inválido.'); return; }
    setDatos(null); setError(null); setResultado(null);
    getCentro(n)
      .then(setDatos)
      .catch((e) => setError(e instanceof ApiError ? e.message : 'No se pudo cargar el centro.'));
  }, [id]);

  async function auditar() {
    if (!datos) return;
    setAuditando(true); setErrorAuditoria(null);
    try {
      setResultado(await auditarCentro(datos.centro.id));
    } catch (e) {
      setErrorAuditoria(e instanceof ApiError ? e.message : 'No se pudo auditar el centro.');
    } finally {
      setAuditando(false);
    }
  }

  if (error) {
    return (
      <div className="pagina">
        <Link to="/centros" className="volver">← Volver a centros</Link>
        <div className="tarjeta" role="alert" style={{ color: 'var(--error)', marginTop: 12 }}>{error}</div>
      </div>
    );
  }
  if (!datos) return <p style={{ color: 'var(--gris)' }}>Cargando centro…</p>;

  const { centro: c, lotes } = datos;
  const pct = Math.min(100, (c.densidadKgM3 / c.densidadMaxKgM3) * 100);
  const ficha: [string, string][] = [
    ['Ubicación', c.ubicacion ?? SIN_DATO],
    ['Zona sanitaria', c.region ? `${c.zona} (${c.region})` : c.zona],
    ['Volumen', c.volumenM3 == null ? SIN_DATO : `${nf.format(c.volumenM3)} m³`],
    ['Profundidad', c.profundidadM == null ? SIN_DATO : `${c.profundidadM} m`],
    ['Tipo de agua', c.tipoAgua ?? SIN_DATO],
    ['En operación desde', c.fechaInicio ?? SIN_DATO],
  ];

  return (
    <div className="pagina">
      <Link to="/centros" className="volver">← Volver a centros</Link>

      <div className="centros__cab" style={{ marginTop: 8 }}>
        <h1 className="pagina__titulo" style={{ margin: 0 }}>{c.nombre}</h1>
        <span className={`estado estado--${c.estadoOperativo.toLowerCase().replace(/\s+/g, '-')}`}>{c.estadoOperativo}</span>
        <span style={{ flex: 1 }} />
        {esAdmin && (
          <button className="boton-naranjo" onClick={() => void auditar()} disabled={auditando}>
            {auditando ? 'Auditando…' : 'Auditar centro'}
          </button>
        )}
      </div>

      {errorAuditoria && <div className="login__alerta" role="alert" style={{ marginBottom: 12 }}>{errorAuditoria}</div>}
      {resultado && (
        <div className="dash__mensaje" style={{ marginBottom: 12 }}>
          Auditoría de «{resultado.centro}»: densidad {resultado.densidadKgM3} kg/m³ (máx. {resultado.densidadMaxKgM3}) →{' '}
          <b>{resultado.estadoOperativo}</b>. <span className="origen">⚙ {resultado.origen}</span>
        </div>
      )}

      <div className="detalle__fila">
        <section className="tarjeta">
          <h3 className="detalle__h">Ficha del centro</h3>
          <dl className="ficha">
            {ficha.map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{v}</dd></div>))}
          </dl>
        </section>

        <section className="tarjeta">
          <h3 className="detalle__h">Densidad de cultivo</h3>
          <p className="detalle__grande">
            {c.densidadKgM3.toFixed(1)} <small>/ {c.densidadMaxKgM3} kg/m³ máx.</small>
          </p>
          <div className="medidor medidor--grande">
            <div className="medidor__relleno" style={{ width: `${pct}%`, background: pct > 90 ? 'var(--naranjo)' : 'var(--azul)' }} />
          </div>
          <p className="detalle__nota">Biomasa total activa: <b>{nf.format(c.biomasaTotalKg)} kg</b> en {c.lotesActivos} lotes.</p>
          <span className="origen">⚙ {datos.origen}</span>
        </section>
      </div>

      <section className="tarjeta" style={{ marginTop: 16 }}>
        <h3 className="detalle__h">Lotes del centro</h3>
        {lotes.length === 0 ? (
          <p style={{ color: 'var(--gris)' }}>Este centro no tiene lotes registrados.</p>
        ) : (
          <div className="tabla-scroll">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Lote</th><th>Especie</th><th>Ingreso</th><th>Peces actuales</th>
                  <th>Peso prom. (g)</th><th>Biomasa (kg)</th><th>Mortalidad</th><th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {lotes.map((l) => (
                  <tr key={l.id}>
                    <td>#{l.id}</td>
                    <td>{l.especie}</td>
                    <td>{l.fechaIngreso}</td>
                    <td>{nf.format(l.cantidadActual)}</td>
                    <td>{nf.format(l.pesoPromedioG)}</td>
                    <td>{nf.format(l.biomasaKg)}</td>
                    <td className={l.mortalidadPct > 6 ? 'celda-alerta' : ''}>{l.mortalidadPct.toFixed(1)} %</td>
                    <td><span className={`estado estado--${l.estado === 'ACTIVO' ? 'ok' : 'inactivo'}`}>{l.estado}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
