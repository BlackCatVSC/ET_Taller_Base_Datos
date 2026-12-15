import { useState, type FormEvent } from 'react';
import { ApiError, login } from '../../api';
import { useAuth } from '../../AuthContext';
import './login.css';

export default function LoginPage() {
  const { iniciar } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [verClave, setVerClave] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [bloqueada, setBloqueada] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setAviso(null);
    if (!email.trim() || !password) {
      setError('Ingresa tu correo y tu contraseña.');
      return;
    }
    setCargando(true);
    try {
      const sesion = await login(email.trim(), password);
      iniciar(sesion);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setBloqueada(Boolean(err.bloqueada));
        if (err.intentosRestantes !== undefined) {
          setAviso(
            `Te ${err.intentosRestantes === 1 ? 'queda 1 intento' : `quedan ${err.intentosRestantes} intentos`} antes de que la cuenta se bloquee.`,
          );
        }
      } else {
        setError('Ocurrió un error inesperado.');
      }
    } finally {
      setCargando(false);
    }
  }

  return (
    <main className="login">
      <section className="login__marca" aria-hidden="true">
        <div className="login__logo">
          <span className="login__gota" />
          <span>SIGMA-Aqua</span>
        </div>
        <h2>Gestión y monitoreo de centros de cultivo</h2>
        <p>Lotes, calidad del agua, alertas y auditoría en un solo lugar.</p>
        <div className="login__olas" />
      </section>

      <section className="login__panel">
        <form className="login__form" onSubmit={enviar} noValidate>
          <h1>Iniciar sesión</h1>
          <p className="login__sub">Ingresa con tu cuenta institucional.</p>

          {error && (
            <div className={`login__alerta ${bloqueada ? 'login__alerta--bloqueo' : ''}`} role="alert">
              {error}
            </div>
          )}
          {aviso && <div className="login__aviso">{aviso}</div>}

          <label htmlFor="email">Correo</label>
          <input
            id="email"
            type="email"
            autoComplete="username"
            placeholder="nombre@empresa.cl"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={cargando}
          />

          <label htmlFor="password">Contraseña</label>
          <div className="login__clave">
            <input
              id="password"
              type={verClave ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={cargando}
            />
            <button type="button" className="login__ver" onClick={() => setVerClave((v) => !v)}>
              {verClave ? 'Ocultar' : 'Ver'}
            </button>
          </div>

          <button type="submit" className="login__boton" disabled={cargando}>
            {cargando ? 'Ingresando…' : 'Ingresar'}
          </button>
        </form>
      </section>
    </main>
  );
}
