import { api } from './api.js';

function rutaCurso(cursoId) {
  return `/cursos/${encodeURIComponent(cursoId)}`;
}

function rutaLeccion(id) {
  return `/lecciones/${encodeURIComponent(id)}`;
}

export async function crearLeccion(cursoId, datos) {
  const respuesta = await api.post(`${rutaCurso(cursoId)}/lecciones`, datos);
  return respuesta.data;
}

export async function actualizarLeccion(id, datos) {
  const respuesta = await api.put(rutaLeccion(id), datos);
  return respuesta.data;
}

export async function eliminarLeccion(id) {
  const respuesta = await api.delete(rutaLeccion(id));
  return respuesta.data;
}

// `ids` es la lista completa de lecciones del curso en el orden nuevo.
export async function reordenarLecciones(cursoId, ids) {
  const respuesta = await api.patch(`${rutaCurso(cursoId)}/lecciones/orden`, { orden: ids });
  return respuesta.data;
}
