import { errorNoEncontrado, MENSAJE_CURSO_NO_ENCONTRADO } from '../../errors/recursos.js';
import { aOffset, respuestaPaginada } from '../../utils/paginacion.js';
import {
  serializarCursoInstructor,
  serializarLeccionInstructor,
} from '../../utils/serializadores.js';
import { crearRepositorioLecciones } from '../lecciones/lecciones.repository.js';
import { crearRepositorioCursos } from './cursos.repository.js';

export function crearServicioCursos(modelos) {
  const cursos = crearRepositorioCursos(modelos);
  const lecciones = crearRepositorioLecciones(modelos);

  async function cursoConTotales(id, transaction) {
    const curso = await cursos.buscarCursoConTotales(id, transaction);
    if (!curso) {
      throw errorNoEncontrado(MENSAJE_CURSO_NO_ENCONTRADO);
    }
    return curso;
  }

  return {
    async crear(instructorId, datos) {
      const curso = await cursos.crear({ ...datos, instructorId, estado: 'borrador' });
      return serializarCursoInstructor({
        ...curso.get({ plain: true }),
        totalLecciones: 0,
        totalInscritos: 0,
      });
    },

    async actualizar(curso, datos) {
      return cursos.enTransaccion(async (transaction) => {
        await cursos.actualizar(curso, datos, transaction);
        return serializarCursoInstructor(await cursoConTotales(curso.id, transaction));
      });
    },

    async listarDelInstructor(instructorId, { page, limit, estado }) {
      const [filas, total] = await cursos.listarDelInstructor({
        instructorId,
        estado,
        ...aOffset({ page, limit }),
      });
      return respuestaPaginada(filas.map(serializarCursoInstructor), total, { page, limit });
    },

    async detalle(id) {
      const [curso, filas] = await Promise.all([
        cursoConTotales(id),
        lecciones.listarConTotales(id),
      ]);
      return {
        ...serializarCursoInstructor(curso),
        totalLecciones: filas.length,
        lecciones: filas.map(serializarLeccionInstructor),
      };
    },
  };
}
