import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../hooks/useAuth.js';
import { decidirAcceso } from './acceso.js';

export function RutaProtegida({ roles }) {
  const { usuario, motivoCierre } = useAuth();
  const { pathname, search, hash } = useLocation();
  const decision = decidirAcceso(usuario, roles);

  if (decision === 'login') {
    const state =
      motivoCierre === 'voluntario'
        ? null
        : { desde: { pathname, search, hash }, motivo: motivoCierre };
    return <Navigate to="/login" replace state={state} />;
  }
  if (decision === 'sin-permiso') {
    return <Navigate to="/" replace />;
  }
  return <Outlet />;
}
