import { notificarCierre } from './eventosSesion.js';
import { borrarSesion, leerSesion, revisarSesion } from './sesionGuardada.js';

const RUTA_LOGIN = '/auth/login';

export function esRutaDeLogin(url) {
  if (typeof url !== 'string') {
    return false;
  }
  const { pathname } = new URL(url, 'http://ruta.local/');
  return pathname === RUTA_LOGIN || pathname.endsWith(RUTA_LOGIN);
}

export function debeCerrarSesion({ status, url, tokenEnviado, tokenActual }) {
  const hayOtraSesion = Boolean(tokenActual) && tokenActual !== tokenEnviado;
  return status === 401 && !esRutaDeLogin(url) && !hayOtraSesion;
}

function tokenDeCabecera(cabeceras) {
  const valor = cabeceras?.Authorization;
  return typeof valor === 'string' ? valor.replace(/^Bearer\s+/i, '') : null;
}

const DEPENDENCIAS = { revisarSesion, leerSesion, borrarSesion, notificarCierre };

export function instalarInterceptores(instancia, dependencias = DEPENDENCIAS) {
  const {
    revisarSesion: revisar,
    leerSesion: leer,
    borrarSesion: borrar,
    notificarCierre: notificar,
  } = dependencias;

  instancia.interceptors.request.use((config) => {
    const { sesion, descartada } = revisar();
    if (descartada) {
      notificar();
    }
    if (sesion) {
      config.headers.Authorization = `Bearer ${sesion.token}`;
    }
    return config;
  });

  instancia.interceptors.response.use(
    (respuesta) => respuesta,
    (error) => {
      const cierra = debeCerrarSesion({
        status: error.response?.status,
        url: error.config?.url,
        tokenEnviado: tokenDeCabecera(error.config?.headers),
        tokenActual: leer()?.token ?? null,
      });
      if (cierra) {
        borrar();
        notificar();
      }
      return Promise.reject(error);
    },
  );
}
