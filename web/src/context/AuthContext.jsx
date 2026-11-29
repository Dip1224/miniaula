import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { suscribirCierre } from '../services/eventosSesion.js';
import {
  borrarSesion,
  esSesionValida,
  guardarSesion,
  leerSesion,
  vencimientoDe,
} from '../services/sesionGuardada.js';
import { AuthContexto } from './authContexto.js';

const ESPERA_MAXIMA_MS = 2_147_483_647;

function desdeDe({ pathname, search, hash }) {
  return { pathname, search, hash };
}

function haVencido(sesion) {
  return vencimientoDe(sesion.token) <= Date.now();
}

function esperaHastaVencer(sesion) {
  const restante = vencimientoDe(sesion.token) - Date.now();
  return Math.min(Math.max(restante, 0), ESPERA_MAXIMA_MS);
}

function useCierrePorVencimiento(sesion, cerrarPorVencimiento) {
  useEffect(() => suscribirCierre(cerrarPorVencimiento), [cerrarPorVencimiento]);

  useEffect(() => {
    if (!sesion) {
      return undefined;
    }
    const temporizador = setTimeout(() => {
      if (haVencido(sesion)) {
        cerrarPorVencimiento();
      }
    }, esperaHastaVencer(sesion));
    return () => clearTimeout(temporizador);
  }, [sesion, cerrarPorVencimiento]);

  useEffect(() => {
    const revisar = () => {
      if (sesion && haVencido(sesion)) {
        cerrarPorVencimiento();
      }
    };
    document.addEventListener('visibilitychange', revisar);
    window.addEventListener('focus', revisar);
    return () => {
      document.removeEventListener('visibilitychange', revisar);
      window.removeEventListener('focus', revisar);
    };
  }, [sesion, cerrarPorVencimiento]);
}

export function AuthProvider({ children }) {
  const [sesion, setSesion] = useState(() => leerSesion());
  const [motivoCierre, setMotivoCierre] = useState(null);
  const sesionActual = useRef(sesion);
  const ubicacion = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    ubicacion.current = location;
  }, [location]);

  const aplicar = useCallback((nueva, motivo) => {
    sesionActual.current = nueva;
    setSesion(nueva);
    setMotivoCierre(motivo);
  }, []);

  const cerrarPorVencimiento = useCallback(() => {
    if (!sesionActual.current) {
      return;
    }
    borrarSesion();
    aplicar(null, 'expirada');
    navigate('/login', {
      replace: true,
      state: { desde: desdeDe(ubicacion.current), motivo: 'expirada' },
    });
  }, [aplicar, navigate]);

  useCierrePorVencimiento(sesion, cerrarPorVencimiento);

  const iniciarSesion = useCallback(
    ({ token, usuario }) => {
      const nueva = { token, usuario };
      if (!esSesionValida(nueva)) {
        throw new Error('La sesión recibida no es válida');
      }
      guardarSesion(nueva);
      aplicar(nueva, null);
    },
    [aplicar],
  );

  const cerrarSesion = useCallback(() => {
    borrarSesion();
    aplicar(null, 'voluntario');
  }, [aplicar]);

  const actualizarUsuario = useCallback(
    (usuario) => {
      const nueva = { token: sesionActual.current?.token, usuario };
      if (!sesionActual.current || !esSesionValida(nueva)) {
        throw new Error('El usuario recibido no corresponde a la sesión');
      }
      guardarSesion(nueva);
      aplicar(nueva, null);
    },
    [aplicar],
  );

  const valor = useMemo(
    () => ({
      usuario: sesion?.usuario ?? null,
      token: sesion?.token ?? null,
      estaAutenticado: sesion !== null,
      motivoCierre,
      iniciarSesion,
      cerrarSesion,
      actualizarUsuario,
    }),
    [sesion, motivoCierre, iniciarSesion, cerrarSesion, actualizarUsuario],
  );

  return <AuthContexto value={valor}>{children}</AuthContexto>;
}
