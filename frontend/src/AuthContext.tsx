import { createContext, useContext, useState, type ReactNode } from 'react';
import type { Usuario } from './api';

type Sesion = { token: string; usuario: Usuario };
type AuthValue = {
  sesion: Sesion | null;
  iniciar: (s: Sesion) => void;
  cerrar: () => void;
};

const CLAVE = 'sigma-aqua-sesion';
const AuthContext = createContext<AuthValue | null>(null);

function leerSesion(): Sesion | null {
  try {
    const crudo = sessionStorage.getItem(CLAVE);
    return crudo ? (JSON.parse(crudo) as Sesion) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Sesion | null>(leerSesion);

  const iniciar = (s: Sesion) => {
    sessionStorage.setItem(CLAVE, JSON.stringify(s));
    setSesion(s);
  };
  const cerrar = () => {
    sessionStorage.removeItem(CLAVE);
    setSesion(null);
  };

  return <AuthContext.Provider value={{ sesion, iniciar, cerrar }}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
