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

// Progreso del estudiante en el curso, o `null` si no está inscrito (403 `NO_INSCRITO`).
// Cualquier otro error se propaga. Sirve para saber si hay inscripción y dónde seguir.
export async function buscarProgreso(cursoId) {
  try {
    return await obtenerProgreso(cursoId);
  } catch (error) {
    if (error?.response?.status === 403 && error.response.data?.error?.code === 'NO_INSCRITO') {
      return null;
    }
    throw error;
  }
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
