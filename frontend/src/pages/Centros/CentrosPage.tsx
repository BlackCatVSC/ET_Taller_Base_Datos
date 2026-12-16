import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError, getCentros, type CentroResumen } from '../../api';
import './centros.css';

export default function CentrosPage() {
  const navegar = useNavigate();
  const [centros, setCentros] = useState<CentroResumen[] | null>(null);
  const [origen, setOrigen] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [zona, setZona] = useState('');
  const [estado, setEstado] = useState('');

  useEffect(() => {
    getCentros()
      .then((r) => { setCentros(r.datos); setOrigen(r.origen); })
      .catch((e) => setError(e instanceof ApiError ? e.message : 'No se pudieron cargar los centros.'));
  }, []);

  const zonas = useMemo(() => [...new Set((centros ?? []).map((c) => c.zona))].sort(), [centros]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return (centros ?? []).filter(
      (c) =>
        (!q || c.nombre.toLowerCase().includes(q)) &&
        (!zona || c.zona === zona) &&
        (!estado || c.estadoOperativo === estado),
    );
  }, [centros, busqueda, zona, estado]);

  if (error) return <div className="tarjeta" role="alert" style={{ color: 'var(--error)' }}>{error}</div>;
  if (!centros) return <p style={{ color: 'var(--gris)' }}>Cargando centros…</p>;

  return (
    <div className="pagina">
      <div className="centros__cab">
        <h1 className="pagina__titulo">Centros de cultivo</h1>
        <span className="origen">⚙ {origen}</span>
      </div>

      <div className="tarjeta centros__filtros">
        <input
          type="search"
          placeholder="Buscar por nombre…"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          aria-label="Buscar centro"
        />
        <select value={zona} onChange={(e) => setZona(e.target.value)} aria-label="Filtrar por zona">
          <option value="">Todas las zonas</option>
          {zonas.map((z) => <option key={z}>{z}</option>)}
        </select>
        <select value={estado} onChange={(e) => setEstado(e.target.value)} aria-label="Filtrar por estado">
          <option value="">Todos los estados</option>
          <option value="OK">OK</option>
          <option value="ADVERTENCIA">Advertencia</option>
          <option value="SOBREDENSIDAD">Sobredensidad</option>
          <option value="RESTRINGIDA">Zona restringida</option>
          <option value="SIN VOLUMEN">Sin volumen</option>
          <option value="INACTIVO">Inactivo</option>
        </select>
        <span className="centros__conteo">{filtrados.length} de {centros.length}</span>
      </div>

      {filtrados.length === 0 ? (
        <div className="tarjeta" style={{ textAlign: 'center', color: 'var(--gris)' }}>Ningún centro coincide con el filtro.</div>
      ) : (
        <div className="centros__grilla">
          {filtrados.map((c) => {
            const pct = Math.min(100, (c.densidadKgM3 / c.densidadMaxKgM3) * 100);
            return (
              <button key={c.id} className="tarjeta centro" onClick={() => navegar(`/centros/${c.id}`)}>
                <div className="centro__arriba">
                  <strong>{c.nombre}</strong>
                  <span className={`estado estado--${c.estadoOperativo.toLowerCase().replace(/\s+/g, '-')}`}>{c.estadoOperativo}</span>
                </div>
                <small>{c.zona} · {c.region}</small>
                <div className="centro__datos">
                  <span><b>{c.lotesActivos}</b> lotes activos</span>
                  <span><b>{c.densidadKgM3.toFixed(1)}</b> / {c.densidadMaxKgM3} kg/m³</span>
                </div>
                <div className="medidor" aria-label={`Densidad ${pct.toFixed(0)}% del máximo`}>
                  <div
                    className="medidor__relleno"
                    style={{ width: `${pct}%`, background: pct > 100 * 0.9 ? 'var(--naranjo)' : 'var(--azul)' }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
