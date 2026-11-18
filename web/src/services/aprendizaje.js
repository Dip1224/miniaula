import { api } from './api.js';

function rutaLeccion(id) {
  return `/lecciones/${encodeURIComponent(id)}`;
}

// Lectura del estudiante inscrito: el contenido, o el cuestionario sin la respuesta correcta.
export async function obtenerLeccion(id) {
  const respuesta = await api.get(rutaLeccion(id));
  return respuesta.data;
}

export async function obtenerProgreso(cursoId) {
  const respuesta = await api.get(`/cursos/${encodeURIComponent(cursoId)}/progreso`);
  return respuesta.data;
}

export async function completarLeccion(id) {
  const respuesta = await api.post(`${rutaLeccion(id)}/completar`);
  return respuesta.data;
}

// `respuestas`: `[{ preguntaId, indice }]`. La nota la calcula el servidor.
export async function rendirCuestionario(id, respuestas) {
  const respuesta = await api.post(`${rutaLeccion(id)}/intentos`, { respuestas });
  return respuesta.data;
}
