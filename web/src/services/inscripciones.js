import { api } from './api.js';

export async function inscribirse(cursoId) {
  const respuesta = await api.post(`/cursos/${encodeURIComponent(cursoId)}/inscripcion`);
  return respuesta.data;
}

export async function listarMisInscripciones({ page, limit }) {
  const respuesta = await api.get('/inscripciones/mias', { params: { page, limit } });
  return respuesta.data;
}
