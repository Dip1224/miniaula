import { api } from './api.js';

const POR_PAGINA_MAXIMA = 50;

export async function inscribirse(cursoId) {
  const respuesta = await api.post(`/cursos/${encodeURIComponent(cursoId)}/inscripcion`);
  return respuesta.data;
}

export async function listarMisInscripciones({ page, limit }) {
  const respuesta = await api.get('/inscripciones/mias', { params: { page, limit } });
  return respuesta.data;
}

// Devuelve la inscripción del estudiante en `cursoId`, o `null` si no está inscrito. La API
// todavía no tiene un endpoint para preguntarlo por curso: se recorren sus inscripciones
// (50 por página) hasta encontrarlo. Cuando exista `GET /cursos/:id/progreso`, solo hay que
// cambiar esta función.
export async function buscarInscripcion(cursoId) {
  let pagina = 1;
  let totalPaginas = 1;
  while (pagina <= totalPaginas) {
    const { data, meta } = await listarMisInscripciones({ page: pagina, limit: POR_PAGINA_MAXIMA });
    const encontrada = data.find(({ curso }) => curso.id === Number(cursoId));
    if (encontrada) return encontrada;
    totalPaginas = meta.totalPages;
    pagina += 1;
  }
  return null;
}
