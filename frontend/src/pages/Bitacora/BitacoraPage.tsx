import { useCallback, useEffect, useState } from 'react';
import {
  ApiError, actualizarIncidente, crearIncidente, eliminarIncidente, getBitacora, getCentros, getTanques, getTiposBitacora,
  type Gravedad, type Incidente, type IncidenteEntrada, type TipoIncidente,
} from '../../api';
import { useAuth } from '../../AuthContext';
import FormularioIncidente from './FormularioIncidente';
import './bitacora.css';

const fechaLegible = (f: string) => f.replace('T', ' ');

export default function BitacoraPage() {
  const { sesion } = useAuth();
  const esAdmin = sesion?.usuario.rol === 'Administrador';

  const [tipos, setTipos] = useState<TipoIncidente[]>([]);
  const [gravedades, setGravedades] = useState<Gravedad[]>([]);
  const [centros, setCentros] = useState<string[]>([]);
  const [tanques, setTanques] = useState<{ nombre: string; centro: string }[]>([]);

  const [incidentes, setIncidentes] = useState<Incidente[] | null>(null);
  const [origen, setOrigen] = useState('');
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const [fCentro, setFCentro] = useState('');
  const [fTipo, setFTipo] = useState('');
  const [fGravedad, setFGravedad] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [q, setQ] = useState('');

  const [formulario, setFormulario] = useState<{ editando: Incidente | null } | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [errorForm, setErrorForm] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState<string | null>(null);

  // Catálogos para el formulario y los filtros (una sola vez).
  useEffect(() => {
    Promise.all([getTiposBitacora(), getCentros(), getTanques()])
      .then(([t, c, tq]) => {
        setTipos(t.tipos);
        setGravedades(t.gravedades);
        setCentros(c.datos.map((x) => x.nombre).sort());
        setTanques(tq.datos.map((x) => ({ nombre: x.nombre, centro: x.centro })));
      })
      .catch((e) => setError(e instanceof ApiError ? e.message : 'No se pudieron cargar los catálogos.'));
  }, []);

  // Búsqueda con pequeña espera para no consultar en cada tecla.
  useEffect(() => {
    const t = setTimeout(() => setQ(busqueda), 300);
    return () => clearTimeout(t);
  }, [busqueda]);

  const cargar = useCallback(async () => {
    try {
      const r = await getBitacora({ centro: fCentro, tipo: fTipo, gravedad: fGravedad, q });
      setIncidentes(r.datos);
      setOrigen(r.origen);
      setTotal(r.total);
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo cargar la bitácora.');
    }
  }, [fCentro, fTipo, fGravedad, q]);

  useEffect(() => { void cargar(); }, [cargar]);

  async function guardar(datos: IncidenteEntrada) {
    setGuardando(true);
    setErrorForm(null);
    try {
      if (formulario?.editando) {
        await actualizarIncidente(formulario.editando._id, datos);
        setAviso('Registro actualizado.');
      } else {
        await crearIncidente(datos);
        setAviso('Registro creado.');
      }
      setFormulario(null);
      await cargar();
    } catch (e) {
      setErrorForm(e instanceof ApiError ? e.message : 'No se pudo guardar.');
    } finally {
      setGuardando(false);
    }
  }

  async function eliminar(id: string) {
    try {
      await eliminarIncidente(id);
      setAviso('Registro eliminado.');
    } catch (e) {
      setAviso(e instanceof ApiError ? e.message : 'No se pudo eliminar.');
    } finally {
      setConfirmando(null);
      await cargar();
    }
  }

  const etiquetaTipo = (clave: string) => tipos.find((t) => t.clave === clave)?.etiqueta ?? clave;
  const etiquetaCampo = (tipo: string, clave: string) =>
    tipos.find((t) => t.clave === tipo)?.campos.find((c) => c.clave === clave)?.etiqueta ?? clave;

  if (error && !incidentes) return <div className="tarjeta" role="alert" style={{ color: 'var(--error)' }}>{error}</div>;
  if (!incidentes) return <p style={{ color: 'var(--gris)' }}>Cargando bitácora…</p>;

  return (
    <div className="pagina">
      <div className="centros__cab">
        <h1 className="pagina__titulo">Bitácora de incidentes</h1>
        <span className="origen">⚙ {origen}</span>
        <span style={{ flex: 1 }} />
        {!formulario && (
          <button className="boton-naranjo" onClick={() => { setErrorForm(null); setFormulario({ editando: null }); }}>
            + Nuevo registro
          </button>
        )}
      </div>

      {formulario && (
        <FormularioIncidente
          key={formulario.editando?._id ?? 'nuevo'}
          inicial={formulario.editando}
          tipos={tipos}
          gravedades={gravedades}
          centros={centros}
          tanques={tanques}
          guardando={guardando}
          error={errorForm}
          onGuardar={(d) => void guardar(d)}
          onCancelar={() => setFormulario(null)}
        />
      )}

      {aviso && <div className="dash__mensaje" role="status" style={{ margin: '12px 0' }}>{aviso}</div>}

      <div className="tarjeta centros__filtros">
        <input type="search" placeholder="Buscar en descripción o etiquetas…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar" />
        <select value={fCentro} onChange={(e) => setFCentro(e.target.value)} aria-label="Filtrar por centro">
          <option value="">Todos los centros</option>
          {centros.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select value={fTipo} onChange={(e) => setFTipo(e.target.value)} aria-label="Filtrar por tipo">
          <option value="">Todos los tipos</option>
          {tipos.map((t) => <option key={t.clave} value={t.clave}>{t.etiqueta}</option>)}
        </select>
        <select value={fGravedad} onChange={(e) => setFGravedad(e.target.value)} aria-label="Filtrar por gravedad">
          <option value="">Toda gravedad</option>
          {gravedades.map((g) => <option key={g}>{g}</option>)}
        </select>
        <span className="centros__conteo">{incidentes.length} de {total}</span>
      </div>

      {incidentes.length === 0 ? (
        <div className="tarjeta" style={{ textAlign: 'center', color: 'var(--gris)', padding: 32 }}>Ningún registro coincide con el filtro.</div>
      ) : (
        <ul className="al__lista">
          {incidentes.map((i) => (
            <li key={i._id} className={`tarjeta al__item al__item--${i.gravedad.toLowerCase()}`}>
              <div className="al__cab">
                <span className={`sev sev--${i.gravedad.toLowerCase()}`}>{i.gravedad}</span>
                <strong>{etiquetaTipo(i.tipo)}</strong>
                <span className="al__rango">{i.centro}{i.tanque ? ` · ${i.tanque}` : ''}</span>
                <small className="al__meta">{fechaLegible(i.fecha)}</small>
              </div>
              <p className="bit__desc">{i.descripcion}</p>

              {Object.keys(i.detalles).length > 0 && (
                <dl className="bit__det">
                  {Object.entries(i.detalles).map(([k, v]) => (
                    <div key={k}><dt>{etiquetaCampo(i.tipo, k)}</dt><dd>{String(v)}</dd></div>
                  ))}
                </dl>
              )}
              {i.acciones.length > 0 && <ul className="bit__acc">{i.acciones.map((a) => <li key={a}>{a}</li>)}</ul>}
              {i.etiquetas.length > 0 && (
                <div className="bit__tags">{i.etiquetas.map((t) => <span key={t}>#{t}</span>)}</div>
              )}

              <div className="al__pie">
                <small className="al__meta">
                  Registrado por {i.autor}{i.alertaId ? ` · Alerta Oracle #${i.alertaId}` : ''}
                </small>
                <div className="bit__acciones">
                  <button className="bit__link" onClick={() => { setErrorForm(null); setFormulario({ editando: i }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
                    Editar
                  </button>
                  {esAdmin && (confirmando === i._id ? (
                    <>
                      <span className="al__meta">¿Eliminar definitivamente?</span>
                      <button className="bit__link bit__link--peligro" onClick={() => void eliminar(i._id)}>Sí, eliminar</button>
                      <button className="bit__link" onClick={() => setConfirmando(null)}>No</button>
                    </>
                  ) : (
                    <button className="bit__link bit__link--peligro" onClick={() => setConfirmando(i._id)}>Eliminar</button>
                  ))}
                </div>
              </div>

              <details className="bit__json">
                <summary>Ver documento (JSON almacenado)</summary>
                <pre>{JSON.stringify(i, null, 2)}</pre>
              </details>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
