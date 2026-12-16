import { useCallback, useEffect, useState } from 'react';
import {
  ApiError, ejecutarAuditoria, getAlertas, getAuditoria, getIca, getResumen,
  type Alerta, type CentroAuditoria, type IcaTanque, type Resumen,
} from '../../api';
import { useAuth } from '../../AuthContext';
import './dashboard.css';

type Datos = {
  resumen: Resumen;
  ica: { origen: string; datos: IcaTanque[] };
  alertas: { origen: string; datos: Alerta[] };
  auditoria: { origen: string; datos: CentroAuditoria[] };
};

const nf = new Intl.NumberFormat('es-CL');

const colorIca = (v: number) => (v >= 80 ? 'var(--azul)' : v >= 60 ? '#5b8fd1' : 'var(--naranjo)');

function Origen({ texto }: { texto: string }) {
  return <span className="origen" title="Objeto de base de datos que entrega este dato">⚙ {texto}</span>;
}

export default function DashboardPage() {
  const { sesion } = useAuth();
  const esAdmin = sesion?.usuario.rol === 'Administrador';

  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [auditando, setAuditando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      const [resumen, ica, alertas, auditoria] = await Promise.all([getResumen(), getIca(), getAlertas(), getAuditoria()]);
      setDatos({ resumen, ica, alertas, auditoria });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo cargar el dashboard.');
    }
  }, []);

  useEffect(() => { void cargar(); }, [cargar]);

  async function auditar() {
    setAuditando(true);
    setMensaje(null);
    try {
      const r = await ejecutarAuditoria();
      setMensaje(`Auditoría ejecutada: ${r.centrosAuditados} centros revisados.`);
      await cargar();
    } catch (e) {
      setMensaje(e instanceof ApiError ? e.message : 'No se pudo ejecutar la auditoría.');
    } finally {
      setAuditando(false);
    }
  }

  if (error) {
    return (
      <div className="tarjeta dash__error" role="alert">
        {error} <button onClick={() => void cargar()}>Reintentar</button>
      </div>
    );
  }
  if (!datos) return <p className="dash__cargando">Cargando dashboard…</p>;

  const { resumen, ica, alertas, auditoria } = datos;
  const tarjetas = [
    { titulo: 'Centros activos', valor: nf.format(resumen.centrosActivos.valor), origen: resumen.centrosActivos.origen },
    { titulo: 'Biomasa total', valor: `${nf.format(resumen.biomasaTotalTon.valor)} ton`, origen: resumen.biomasaTotalTon.origen },
    { titulo: 'Alertas pendientes', valor: nf.format(resumen.alertasPendientes.valor), origen: resumen.alertasPendientes.origen, alerta: true },
    { titulo: 'Lecturas pendientes', valor: nf.format(resumen.lecturasPendientes.valor), origen: resumen.lecturasPendientes.origen },
  ];

  return (
    <div className="dash">
      <section className="dash__tarjetas">
        {tarjetas.map((t) => (
          <article key={t.titulo} className={`tarjeta stat ${t.alerta ? 'stat--alerta' : ''}`}>
            <span className="stat__titulo">{t.titulo}</span>
            <strong className="stat__valor">{t.valor}</strong>
            <Origen texto={t.origen} />
          </article>
        ))}
      </section>

      <section className="dash__fila">
        <article className="tarjeta">
          <header className="bloque__cab">
            <h3>Calidad del agua (ICA) por tanque</h3>
            <Origen texto={ica.origen} />
          </header>
          <div className="barras" role="img" aria-label="Índice de calidad del agua por tanque">
            {ica.datos.map((d) => (
              <div key={d.tanque} className="barra-col">
                <span className="barra-col__valor">{d.valor}</span>
                <div className="barra-col__fondo">
                  <div className="barra-col__relleno" style={{ height: `${d.valor}%`, background: colorIca(d.valor) }} />
                </div>
                <span className="barra-col__nombre" title={d.tanque}>{d.tanque}</span>
              </div>
            ))}
          </div>
          <p className="leyenda">
            <i style={{ background: 'var(--azul)' }} /> Bueno (≥80) <i style={{ background: '#5b8fd1' }} /> Regular (60–79){' '}
            <i style={{ background: 'var(--naranjo)' }} /> Bajo (&lt;60)
          </p>
        </article>

        <article className="tarjeta">
          <header className="bloque__cab">
            <h3>Alertas recientes</h3>
            <Origen texto={alertas.origen} />
          </header>
          <ul className="alertas">
            {alertas.datos.map((a) => (
              <li key={a.id} className="alerta">
                <span className={`sev sev--${a.severidad.toLowerCase()}`}>{a.severidad}</span>
                <div>
                  <strong>{a.sensor}: {a.valor} {a.unidad}</strong>
                  <small>{a.centro} · {a.fecha}</small>
                  <small className="alerta__accion">→ {a.accion}</small>
                </div>
              </li>
            ))}
          </ul>
        </article>
      </section>

      <section className="tarjeta">
        <header className="bloque__cab">
          <div>
            <h3>Auditoría de centros</h3>
            <Origen texto={auditoria.origen} />
          </div>
          {esAdmin && (
            <button className="boton-naranjo" onClick={() => void auditar()} disabled={auditando}>
              {auditando ? 'Ejecutando…' : 'Ejecutar auditoría'}
            </button>
          )}
        </header>
        {mensaje && <div className="dash__mensaje">{mensaje}</div>}
        <div className="tabla-scroll">
          <table className="tabla">
            <thead>
              <tr><th>Centro</th><th>Zona</th><th>Lotes</th><th>Densidad (kg/m³)</th><th>Estado</th></tr>
            </thead>
            <tbody>
              {auditoria.datos.map((c) => (
                <tr key={c.id}>
                  <td>{c.nombre}</td>
                  <td>{c.zona}</td>
                  <td>{c.lotes}</td>
                  <td>{c.densidad.toFixed(1)}</td>
                  <td><span className={`estado estado--${c.estado.toLowerCase().replace(/\s+/g, '-')}`}>{c.estado}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
