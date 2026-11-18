import axios, { AxiosError } from 'axios';
import { vi } from 'vitest';
import { instalarInterceptores } from '../services/interceptores.js';

// Un servidor falso: `servidor.responder(config)` devuelve (o rechaza con) la respuesta de cada
// petición. La instancia lleva los interceptores de verdad, así que un 401 se comporta como en
// producción. Se usa desde `vi.mock('../services/api.js', ...)`.
export const servidor = { responder: vi.fn() };

export function crearApiDePrueba() {
  const api = axios.create({
    baseURL: 'http://localhost:3000/api',
    adapter: async (config) => {
      const { status = 200, data = {} } = await servidor.responder(config);
      const respuesta = { data, status, statusText: '', headers: {}, config };
      if (status >= 400) {
        throw new AxiosError('Error', 'ERR_BAD_REQUEST', config, null, respuesta);
      }
      return respuesta;
    },
  });
  instalarInterceptores(api);
  return api;
}

export function cuerpoDe(config) {
  return JSON.parse(config.data);
}

export function respuestaDeError(status, code, message, details = null) {
  return { status, data: { error: { code, message, details } } };
}
