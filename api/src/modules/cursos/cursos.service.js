import { errorNoEncontrado, MENSAJE_CURSO_NO_ENCONTRADO } from '../../errors/recursos.js';
import {
  errorCuestionarioSinPreguntas,
  errorCursoConInscritos,
  errorCursoSinLecciones,
  errorTransicionInvalida,
} from '../../errors/reglas.js';
import { aOffset, respuestaPaginada } from '../../utils/paginacion.js';
import {
  serializarCursoInstructor,
  serializarLeccionInstructor,
} from '../../utils/serializadores.js';
import { crearRepositorioLecciones } from '../lecciones/lecciones.repository.js';
import { crearRepositorioCursos } from './cursos.repository.js';

const TRANSICIONES = Object.freeze({
  borrador: ['publicado'],
  publicado: ['archivado'],
  archivado: ['publicado'],
});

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

  async function cursoBloqueado(id, transaction) {
    const curso = await cursos.bloquearCurso(id, transaction);
    if (!curso) {
      throw errorNoEncontrado(MENSAJE_CURSO_NO_ENCONTRADO);
    }
    return curso;
  }

  async function validarQueSePuedePublicar(cursoId, transaction) {
    if ((await lecciones.contarDelCurso(cursoId, transaction)) === 0) {
      throw errorCursoSinLecciones();
    }
    const vacio = await lecciones.primerCuestionarioSinPreguntas(cursoId, transaction);
    if (vacio) {
      throw errorCuestionarioSinPreguntas(vacio.titulo);
    }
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

    async cambiarEstado(id, estado) {
      return cursos.enTransaccion(async (transaction) => {
        const curso = await cursoBloqueado(id, transaction);
        if (curso.estado !== estado) {
          if (!TRANSICIONES[curso.estado].includes(estado)) {
            throw errorTransicionInvalida(curso.estado, estado);
          }
          if (estado === 'publicado') {
            await validarQueSePuedePublicar(curso.id, transaction);
          }
          await cursos.cambiarEstado(curso, estado, transaction);
        }
        return serializarCursoInstructor(await cursoConTotales(id, transaction));
      });
    },

    async borrar(id) {
      await cursos.enTransaccion(async (transaction) => {
        const curso = await cursoBloqueado(id, transaction);
        if (await cursos.tieneInscritos(curso.id, transaction)) {
          throw errorCursoConInscritos();
        }
        await cursos.borrar(curso, transaction);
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
