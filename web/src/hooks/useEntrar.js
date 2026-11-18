import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { destinoTrasSesion } from '../routes/acceso.js';
import { useAuth } from './useAuth.js';

// Guarda la sesión recibida de login o registro y lleva a la pantalla que corresponde.
export function useEntrar() {
  const { iniciarSesion } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();
  const desde = state?.desde;

  return useCallback(
    (sesion) => {
      iniciarSesion(sesion);
      navigate(destinoTrasSesion(sesion.usuario, desde), { replace: true });
    },
    [iniciarSesion, navigate, desde],
  );
}
