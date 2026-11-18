import { api } from './api.js';

export async function crearPregunta(leccionId, datos) {
  const respuesta = await api.post(`/lecciones/${encodeURIComponent(leccionId)}/preguntas`, datos);
  return respuesta.data;
}

export async function actualizarPregunta(id, datos) {
  const respuesta = await api.put(`/preguntas/${encodeURIComponent(id)}`, datos);
  return respuesta.data;
}

export async function eliminarPregunta(id) {
  const respuesta = await api.delete(`/preguntas/${encodeURIComponent(id)}`);
  return respuesta.data;
}
