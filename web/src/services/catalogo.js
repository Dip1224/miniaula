import { api } from './api.js';

// Los dos son públicos: no hace falta sesión.
export async function listarCursos({ page, limit, categoria, q }) {
  const params = { page, limit };
  if (categoria) params.categoria = categoria;
  if (q) params.q = q;
  const respuesta = await api.get('/cursos', { params });
  return respuesta.data;
}

export async function obtenerCurso(id) {
  const respuesta = await api.get(`/cursos/${encodeURIComponent(id)}`);
  return respuesta.data;
}
