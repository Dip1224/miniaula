import {
  errorNoEncontrado,
  MENSAJE_CURSO_NO_ENCONTRADO,
  MENSAJE_LECCION_NO_ENCONTRADA,
} from '../../errors/recursos.js';
import {
  errorCuestionarioRendido,
  errorCursoConAvance,
  errorCursoSinLecciones,
  errorLimiteDeLecciones,
  errorTipoNoEditable,
} from '../../errors/reglas.js';
import { MAXIMO_LECCIONES_POR_CURSO } from '../../utils/catalogos.js';
import { serializarLeccionInstructor } from '../../utils/serializadores.js';
import { crearRepositorioCursos } from '../cursos/cursos.repository.js';
import { crearRepositorioLecciones } from './lecciones.repository.js';

function camposDe({ tipo, titulo, contenido, videoUrl, notaMinima }) {
  return tipo === 'cuestionario'
    ? { tipo, titulo, notaMinima, contenido: null, videoUrl: null }
    : { tipo, titulo, contenido, videoUrl, notaMinima: null };
}

export function crearServicioLecciones(modelos) {
  const cursos = crearRepositorioCursos(modelos);
  const lecciones = crearRepositorioLecciones(modelos);

  async function cursoBloqueado(cursoId, mensajeNoEncontrado, transaction) {
    const curso = await cursos.bloquearCurso(cursoId, transaction);
    if (!curso) {
      throw errorNoEncontrado(mensajeNoEncontrado);
    }
    return curso;
  }

  async function leccionReleida(id, transaction) {
    const leccion = await lecciones.buscarConTotales(id, transaction);
    if (!leccion) {
      throw errorNoEncontrado(MENSAJE_LECCION_NO_ENCONTRADA);
    }
    return leccion;
  }

  return {
    async crear(cursoId, datos) {
      return cursos.enTransaccion(async (transaction) => {
        const curso = await cursoBloqueado(cursoId, MENSAJE_CURSO_NO_ENCONTRADO, transaction);
        if ((await lecciones.contarDelCurso(curso.id, transaction)) >= MAXIMO_LECCIONES_POR_CURSO) {
          throw errorLimiteDeLecciones();
        }
        const orden = (await lecciones.ordenMaximo(curso.id, transaction)) + 1;
        const { id } = await lecciones.crear(
          { ...camposDe(datos), orden, cursoId: curso.id },
          transaction,
        );
        await cursos.reabrirInscripciones(curso.id, transaction);
        return serializarLeccionInstructor(await leccionReleida(id, transaction));
      });
    },

    async actualizar(leccionCargada, datos) {
      return cursos.enTransaccion(async (transaction) => {
        await cursoBloqueado(leccionCargada.cursoId, MENSAJE_LECCION_NO_ENCONTRADA, transaction);
        const leccion = await leccionReleida(leccionCargada.id, transaction);
        if (datos.tipo !== leccion.tipo) {
          throw errorTipoNoEditable();
        }
        if (datos.tipo === 'cuestionario' && datos.notaMinima !== leccion.notaMinima) {
          if (leccion.get('rendida')) {
            throw errorCuestionarioRendido();
          }
        }
        await lecciones.actualizar(leccion, camposDe(datos), transaction);
        return serializarLeccionInstructor(await leccionReleida(leccion.id, transaction));
      });
    },

    async borrar(leccionCargada) {
      await cursos.enTransaccion(async (transaction) => {
        const curso = await cursoBloqueado(
          leccionCargada.cursoId,
          MENSAJE_LECCION_NO_ENCONTRADA,
          transaction,
        );
        const leccion = await leccionReleida(leccionCargada.id, transaction);
        if (await cursos.tieneInscritos(curso.id, transaction)) {
          throw errorCursoConAvance();
        }
        if (
          curso.estado !== 'borrador' &&
          (await lecciones.contarDelCurso(curso.id, transaction)) === 1
        ) {
          throw errorCursoSinLecciones();
        }
        await lecciones.borrar(leccion, transaction);
        await lecciones.cerrarHueco(curso.id, leccion.orden, transaction);
      });
    },
  };
}
