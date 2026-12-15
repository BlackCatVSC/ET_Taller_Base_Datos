import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './AuthContext';
import Layout from './components/Layout';
import LoginPage from './pages/Login/LoginPage';
import DashboardPage from './pages/Dashboard/DashboardPage';
import CentrosPage from './pages/Centros/CentrosPage';
import CentroDetallePage from './pages/Centros/CentroDetallePage';
import AlertasPage from './pages/Alertas/AlertasPage';
import MonitoreoPage from './pages/Monitoreo/MonitoreoPage';
import BitacoraPage from './pages/Bitacora/BitacoraPage';

export default function App() {
  const { sesion } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={sesion ? <Navigate to="/" replace /> : <LoginPage />} />

      {/* Rutas protegidas: sin sesión se vuelve al login */}
      <Route element={sesion ? <Layout /> : <Navigate to="/login" replace />}>
        <Route index element={<DashboardPage />} />
        <Route path="centros" element={<CentrosPage />} />
        <Route path="centros/:id" element={<CentroDetallePage />} />
        <Route path="monitoreo" element={<MonitoreoPage />} />
        <Route path="alertas" element={<AlertasPage />} />
        <Route path="bitacora" element={<BitacoraPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
