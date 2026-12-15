import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ApiError, EVENTO_ALERTAS, getHistorial, getStaging, getTanques, procesarCentro, procesarTodo,
  type Medicion, type ParametroClave, type ResultadoCentro, type ResultadoTodo, type StagingResumen,
  type TanqueMonitoreo, type Umbral,
} from '../../api';
import './monitoreo.css';

type Datos = {
  tanques: TanqueMonitoreo[]; umbrales: Record<ParametroClave, Umbral>; origenTanques: string;
  staging: StagingResumen; historial: Medicion[]; origenHistorial: string;
};

const COLUMNAS: { clave: ParametroClave; titulo: string }[] = [
  { clave: 'ph', titulo: 'pH' },
  { clave: 'oxigeno', titulo: 'O₂ (mg/L)' },
  { clave: 'temperatura', titulo: 'Temp. (°C)' },
  { clave: 'salinidad', titulo: 'Salin. (PSU)' },
  { clave: 'turbidez', titulo: 'Turb. (NTU)' },
];

const claseIca = (v: number) => (v >= 80 ? 'ica--bueno' : v >= 60 ? 'ica--regular' : 'ica--bajo');
const etiquetaIca = (v: number) => (v >= 80 ? 'Bueno' : v >= 60 ? 'Regular' : 'Bajo');

function fechaLocalHoy(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function MonitoreoPage() {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [filtroCentro, setFiltroCentro] = useState('');
  const [centroId, setCentroId] = useState('');
  const [fecha, setFecha] = useState(fechaLocalHoy);
  const [procesando, setProcesando] = useState(false);
  const [resCentro, setResCentro] = useState<ResultadoCentro | null>(null);
  const [resTodo, setResTodo] = useState<ResultadoTodo | null>(null);
  const [errorProceso, setErrorProceso] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const [t, staging, h] = await Promise.all([getTanques(), getStaging(), getHistorial()]);
      setDatos({
        tanques: t.datos, umbrales: t.umbrales, origenTanques: t.origen,
        staging, historial: h.datos, origenHistorial: h.origen,
      });
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo cargar el monitoreo.');
    }
  }, []);

  useEffect(() => { void cargar(); }, [cargar]);

  const centros = useMemo(() => {
    const m = new Map<number, string>();
    (datos?.tanques ?? []).forEach((t) => m.set(t.centroId, t.centro));
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [datos]);

  const tanquesVista = useMemo(
    () => (datos?.tanques ?? []).filter((t) => !filtroCentro || String(t.centroId) === filtroCentro),
    [datos, filtroCentro],
  );

  async function ejecutar(accion: () => Promise<void>) {
    setProcesando(true);
    setErrorProceso(null);
    setResCentro(null);
    setResTodo(null);
    try {
      await accion();
      window.dispatchEvent(new Event(EVENTO_ALERTAS)); // actualiza la campana
    } catch (e) {
      setErrorProceso(e instanceof ApiError ? e.message : 'No se pudo procesar.');
    } finally {
      setProcesando(false);
      await cargar();
    }
  }

  const procesarUno = () => ejecutar(async () => setResCentro(await procesarCentro(Number(centroId), fecha)));
  const procesarVarios = () => ejecutar(async () => setResTodo(await procesarTodo()));

  if (error) return <div className="tarjeta" role="alert" style={{ color: 'var(--error)' }}>{error}</div>;
  if (!datos) return <p style={{ color: 'var(--gris)' }}>Cargando monitoreo…</p>;

  const { staging, umbrales } = datos;
  const icaProm = datos.tanques.length
    ? Math.round(datos.tanques.reduce((s, t) => s + t.ica, 0) / datos.tanques.length)
    : 0;
  const fueraTotal = datos.tanques.filter((t) => Object.values(t.fuera).some(Boolean)).length;

  return (
    <div className="pagina">
      <h1 className="pagina__titulo">Monitoreo de calidad del agua</h1>

      <section className="al__resumen mon__resumen">
        <article className="tarjeta al__stat"><span>Tanques monitoreados</span><strong>{datos.tanques.length}</strong></article>
        <article className="tarjeta al__stat"><span>ICA promedio</span><strong>{icaProm}</strong></article>
        <article className="tarjeta al__stat al__stat--naranjo"><span>Tanques con parámetros fuera de rango</span><strong>{fueraTotal}</strong></article>
        <article className="tarjeta al__stat al__stat--naranjo"><span>Lecturas pendientes de procesar</span><strong>{staging.total}</strong></article>
      </section>

      <section className="tarjeta" style={{ marginBottom: 16 }}>
        <header className="bloque__cab">
          <div>
            <h3>Estado actual de los tanques</h3>
            <span className="origen">⚙ {datos.origenTanques}</span>
          </div>
          <select value={filtroCentro} onChange={(e) => setFiltroCentro(e.target.value)} aria-label="Filtrar por centro" className="mon__select">
            <option value="">Todos los centros</option>
            {centros.map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
          </select>
        </header>
        <div className="tabla-scroll">
          <table className="tabla">
            <thead>
              <tr>
                <th>Tanque</th><th>Centro</th>
                {COLUMNAS.map((c) => <th key={c.clave}>{c.titulo}</th>)}
                <th>ICA</th>
              </tr>
              <tr className="mon__rangos">
                <td colSpan={2}>Rango permitido</td>
                {COLUMNAS.map((c) => <td key={c.clave}>{umbrales[c.clave].min} – {umbrales[c.clave].max}</td>)}
                <td />
              </tr>
            </thead>
            <tbody>
              {tanquesVista.map((t) => (
                <tr key={t.id}>
                  <td><strong>{t.nombre}</strong></td>
                  <td>{t.centro}</td>
                  {COLUMNAS.map((c) => (
                    <td key={c.clave} className={t.fuera[c.clave] ? 'celda-alerta' : ''}>{t[c.clave]}</td>
                  ))}
                  <td><span className={`ica ${claseIca(t.ica)}`}>{t.ica} · {etiquetaIca(t.ica)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mon__fila">
        <article className="tarjeta">
          <header className="bloque__cab">
            <div>
              <h3>Procesar lecturas pendientes</h3>
              <span className="origen">⚙ PKG_MONITOREO_AGUA.sp_procesar_lecturas_masivas / sp_procesar_todo</span>
            </div>
          </header>

          <p className="mon__ayuda">
            Las lecturas de los sensores llegan a un buffer (<code>MEDICIONES_STAGING</code>). Al procesarlas pasan al historial,
            se actualiza el estado de los tanques y el trigger crea una alerta por cada valor fuera de rango.
          </p>

          <ul className="mon__pendientes">
            {staging.porCentro.length === 0 && <li className="mon__vacio">No hay lecturas pendientes.</li>}
            {staging.porCentro.map((c) => (
              <li key={c.centroId}><span>{c.centro}</span><b>{c.pendientes}</b></li>
            ))}
          </ul>

          <div className="mon__form">
            <label>
              Centro
              <select value={centroId} onChange={(e) => setCentroId(e.target.value)} disabled={procesando}>
                <option value="">Selecciona un centro…</option>
                {centros.map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
              </select>
            </label>
            <label>
              Fecha
              <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} disabled={procesando} />
            </label>
            <button className="boton-naranjo" onClick={() => void procesarUno()} disabled={procesando || !centroId || !fecha}>
              {procesando ? 'Procesando…' : 'Procesar centro'}
            </button>
          </div>
          <button className="mon__secundario" onClick={() => void procesarVarios()} disabled={procesando || staging.total === 0}>
            Procesar todos los centros
          </button>

          {errorProceso && <div className="login__alerta" role="alert" style={{ marginTop: 12 }}>{errorProceso}</div>}

          {resCentro && (
            <div className={resCentro.codigoError === 0 ? 'mon__resultado' : 'login__alerta'} role="status">
              <b>{resCentro.centro}</b> · {resCentro.fecha}
              <div className="mon__out">
                <span>p_total_procesados: <b>{resCentro.totalProcesados}</b></span>
                <span>p_codigo_error: <b>{resCentro.codigoError}</b>{resCentro.codigoError === 0 && ' (OK)'}</span>
                {resCentro.alertasGeneradas !== undefined && <span>Alertas generadas: <b>{resCentro.alertasGeneradas}</b></span>}
              </div>
              {resCentro.mensaje && <div style={{ marginTop: 6 }}>{resCentro.mensaje}</div>}
              {resCentro.codigoError === 0 && resCentro.totalProcesados === 0 && (
                <div style={{ marginTop: 6 }}>No había lecturas pendientes para ese centro y fecha.</div>
              )}
            </div>
          )}

          {resTodo && (
            <div className="mon__resultado" role="status">
              <b>Procesamiento masivo:</b> {resTodo.totalProcesados} lecturas
              {resTodo.alertasGeneradas !== undefined && <> · {resTodo.alertasGeneradas} alertas generadas</>}
              <ul className="mon__detalle">
                {resTodo.detalle.map((d) => (
                  <li key={d.centroId}>
                    {d.centro}: {d.totalProcesados} {d.codigoError !== 0 && <b className="celda-alerta">(error {d.codigoError})</b>}
                  </li>
                ))}
              </ul>
              {resTodo.detalle.some((d) => d.mensaje) && <div>{resTodo.detalle.find((d) => d.mensaje)?.mensaje}</div>}
            </div>
          )}
        </article>

        <article className="tarjeta">
          <header className="bloque__cab">
            <div>
              <h3>Historial reciente de mediciones</h3>
              <span className="origen">⚙ {datos.origenHistorial}</span>
            </div>
          </header>
          <div className="tabla-scroll">
            <table className="tabla">
              <thead><tr><th>Fecha</th><th>Tanque</th><th>Sensor</th><th>Valor</th></tr></thead>
              <tbody>
                {datos.historial.map((m) => (
                  <tr key={m.id}>
                    <td>{m.fecha}</td>
                    <td>{m.tanque}</td>
                    <td>{m.sensor}</td>
                    <td className={m.fueraDeRango ? 'celda-alerta' : ''}>{m.valor} {m.unidad}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      </section>
    </div>
  );
}
