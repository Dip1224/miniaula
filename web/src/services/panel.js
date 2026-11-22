import { api } from './api.js';

export async function obtenerResumen(cursoId) {
  const respuesta = await api.get(`/instructor/cursos/${encodeURIComponent(cursoId)}/resumen`);
  return respuesta.data;
}
