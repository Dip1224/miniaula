import { api } from './api.js';

export async function obtenerSalud() {
  const respuesta = await api.get('/health');
  return respuesta.data;
}
