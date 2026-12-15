import { useEffect, useState } from 'react';
import { EVENTO_ALERTAS, getResumen } from '../api';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import './layout.css';

type Item = { ruta: string; texto: string; roles?: string[] };

const MENU: Item[] = [
  { ruta: '/', texto: 'Dashboard' },
  { ruta: '/centros', texto: 'Centros' },
  { ruta: '/monitoreo', texto: 'Monitoreo' },
  { ruta: '/alertas', texto: 'Alertas' },
  { ruta: '/bitacora', texto: 'Bitácora' },
];

const TITULOS: Record<string, string> = Object.fromEntries(MENU.map((i) => [i.ruta, i.texto]));

export default function Layout() {
  const { sesion, cerrar } = useAuth();
  const { pathname } = useLocation();
  const navegar = useNavigate();
  const [abierto, setAbierto] = useState(false);

  const [pendientes, setPendientes] = useState<number | null>(null);

  // Campana: se refresca al cambiar de página y cuando se atiende una alerta.
  useEffect(() => {
    const cargar = () => getResumen().then((r) => setPendientes(r.alertasPendientes.valor)).catch(() => {});
    void cargar();
    window.addEventListener(EVENTO_ALERTAS, cargar);
    return () => window.removeEventListener(EVENTO_ALERTAS, cargar);
  }, [pathname]);

  const rol = sesion?.usuario.rol ?? '';
  const items = MENU.filter((i) => !i.roles || i.roles.includes(rol));

  return (
    <div className="shell">
      <aside className={`menu ${abierto ? 'menu--abierto' : ''}`}>
        <div className="menu__marca">
          <span className="menu__gota" />
          SIGMA-Aqua
        </div>
        <nav>
          {items.map((i) => (
            <NavLink
              key={i.ruta}
              to={i.ruta}
              end={i.ruta === '/'}
              className={({ isActive }) => `menu__item ${isActive ? 'menu__item--activo' : ''}`}
              onClick={() => setAbierto(false)}
            >
              {i.texto}
            </NavLink>
          ))}
        </nav>
        <button
          className="menu__salir"
          onClick={() => {
            cerrar();
            navegar('/login');
          }}
        >
          Cerrar sesión
        </button>
      </aside>

      <div className="shell__cuerpo">
        <header className="barra">
          <button className="barra__hamburguesa" onClick={() => setAbierto((v) => !v)} aria-label="Abrir menú">
            ☰
          </button>
          <h2 className="barra__titulo">
            {TITULOS[pathname] ?? (pathname.startsWith('/centros/') ? 'Centros' : 'SIGMA-Aqua')}
          </h2>
          <NavLink to="/alertas" className="barra__campana" aria-label={`Alertas pendientes: ${pendientes ?? 0}`}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 9a6 6 0 1 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9Z" />
              <path d="M10 19a2 2 0 0 0 4 0" />
            </svg>
            {!!pendientes && <span className="barra__contador">{pendientes}</span>}
          </NavLink>
          <div className="barra__usuario">
            <span className="barra__correo">{sesion?.usuario.email}</span>
            <span className="barra__rol">{rol}</span>
          </div>
        </header>
        <main className="shell__contenido">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
