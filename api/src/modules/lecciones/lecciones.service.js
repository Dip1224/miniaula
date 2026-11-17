import { AppError } from '../../errors/AppError.js';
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
import { serializarLeccionInstructor, serializarPregunta } from '../../utils/serializadores.js';
import { crearRepositorioCursos } from '../cursos/cursos.repository.js';
import { crearRepositorioPreguntas } from '../preguntas/preguntas.repository.js';
import { crearRepositorioLecciones } from './lecciones.repository.js';

function camposDe({ tipo, titulo, contenido, videoUrl, notaMinima }) {
  return tipo === 'cuestionario'
    ? { tipo, titulo, notaMinima, contenido: null, videoUrl: null }
    : { tipo, titulo, contenido, videoUrl, notaMinima: null };
}

function errorOrdenNoEsPermutacion() {
  return new AppError(400, 'VALIDACION', 'Datos inválidos', [
    { campo: 'orden', mensaje: 'Tiene que incluir cada lección del curso exactamente una vez' },
  ]);
}

function esPermutacion(ids, actuales) {
  const delCurso = new Set(actuales.map(({ id }) => id));
  return (
    ids.length === delCurso.size &&
    new Set(ids).size === ids.length &&
    ids.every((id) => delCurso.has(id))
  );
}

export function crearServicioLecciones(modelos) {
  const cursos = crearRepositorioCursos(modelos);
  const lecciones = crearRepositorioLecciones(modelos);
  const preguntas = crearRepositorioPreguntas(modelos);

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
    async detalle(leccionCargada) {
      const leccion = await leccionReleida(leccionCargada.id);
      const deLaLeccion = await preguntas.listarDeLeccion(leccion.id);
      return {
        ...serializarLeccionInstructor(leccion),
        preguntas: deLaLeccion.map(serializarPregunta),
      };
    },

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

    async reordenar(cursoId, ids) {
      return cursos.enTransaccion(async (transaction) => {
        const curso = await cursoBloqueado(cursoId, MENSAJE_CURSO_NO_ENCONTRADO, transaction);
        const actuales = await lecciones.listarOrden(curso.id, transaction);
        if (!esPermutacion(ids, actuales)) {
          throw errorOrdenNoEsPermutacion();
        }
        if (await cursos.tieneInscritos(curso.id, transaction)) {
          throw errorCursoConAvance();
        }
        const ordenActual = new Map(actuales.map(({ id, orden }) => [id, orden]));
        const cambios = ids
          .map((id, indice) => ({ id, orden: indice + 1 }))
          .filter(({ id, orden }) => ordenActual.get(id) !== orden);
        if (cambios.length > 0) {
          await lecciones.diferirOrdenUnico(transaction);
          for (const { id, orden } of cambios) {
            await lecciones.cambiarOrden(id, orden, transaction);
          }
        }
        const ordenadas = await lecciones.listarConTotales(curso.id, transaction);
        return { lecciones: ordenadas.map(serializarLeccionInstructor) };
      });
    },
  };
}
