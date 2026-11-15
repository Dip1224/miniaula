import { api } from './api.js';

function rutaCurso(id) {
  return `/cursos/${encodeURIComponent(id)}`;
}

export async function listarMisCursos({ page, limit, estado }) {
  const params = estado ? { page, limit, estado } : { page, limit };
  const respuesta = await api.get('/instructor/cursos', { params });
  return respuesta.data;
}

export async function obtenerMiCurso(id) {
  const respuesta = await api.get(`/instructor${rutaCurso(id)}`);
  return respuesta.data;
}

export async function crearCurso(datos) {
  const respuesta = await api.post('/cursos', datos);
  return respuesta.data;
}

export async function actualizarCurso(id, datos) {
  const respuesta = await api.put(rutaCurso(id), datos);
  return respuesta.data;
}

export async function eliminarCurso(id) {
  const respuesta = await api.delete(rutaCurso(id));
  return respuesta.data;
}

export async function cambiarEstadoCurso(id, estado) {
  const respuesta = await api.patch(`${rutaCurso(id)}/estado`, { estado });
  return respuesta.data;
}
