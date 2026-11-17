import {
  errorNoEncontrado,
  MENSAJE_LECCION_NO_ENCONTRADA,
  MENSAJE_PREGUNTA_NO_ENCONTRADA,
} from '../../errors/recursos.js';
import {
  errorCuestionarioRendido,
  errorCuestionarioSinPreguntas,
  errorLeccionNoEsCuestionario,
} from '../../errors/reglas.js';
import { serializarPregunta } from '../../utils/serializadores.js';
import { crearRepositorioCursos } from '../cursos/cursos.repository.js';
import { crearRepositorioLecciones } from '../lecciones/lecciones.repository.js';
import { crearRepositorioPreguntas } from './preguntas.repository.js';

export function crearServicioPreguntas(modelos) {
  const cursos = crearRepositorioCursos(modelos);
  const lecciones = crearRepositorioLecciones(modelos);
  const preguntas = crearRepositorioPreguntas(modelos);

  async function leccionSinRendir(leccionCargada, transaction) {
    const curso = await cursos.bloquearCurso(leccionCargada.cursoId, transaction);
    const leccion = curso && (await lecciones.buscarConTotales(leccionCargada.id, transaction));
    if (!leccion) {
      throw errorNoEncontrado(MENSAJE_LECCION_NO_ENCONTRADA);
    }
    if (leccion.get('rendida')) {
      throw errorCuestionarioRendido('no se pueden cambiar sus preguntas');
    }
    return { curso, leccion };
  }

  async function preguntaSinRendir(preguntaCargada, leccionCargada, transaction) {
    const curso = await cursos.bloquearCurso(leccionCargada.cursoId, transaction);
    const pregunta = curso && (await preguntas.buscarPregunta(preguntaCargada.id, transaction));
    if (!pregunta) {
      throw errorNoEncontrado(MENSAJE_PREGUNTA_NO_ENCONTRADA);
    }
    const leccion = await lecciones.buscarConTotales(pregunta.leccionId, transaction);
    if (leccion.get('rendida')) {
      throw errorCuestionarioRendido('no se pueden cambiar sus preguntas');
    }
    return { curso, pregunta, leccion };
  }

  return {
    crear: (leccionCargada, datos) =>
      preguntas.enTransaccion(async (transaction) => {
        const { leccion } = await leccionSinRendir(leccionCargada, transaction);
        if (leccion.tipo !== 'cuestionario') {
          throw errorLeccionNoEsCuestionario();
        }
        return serializarPregunta(
          await preguntas.crear({ ...datos, leccionId: leccion.id }, transaction),
        );
      }),

    actualizar: (preguntaCargada, leccionCargada, datos) =>
      preguntas.enTransaccion(async (transaction) => {
        const { pregunta } = await preguntaSinRendir(preguntaCargada, leccionCargada, transaction);
        return serializarPregunta(await preguntas.actualizar(pregunta, datos, transaction));
      }),

    borrar: (preguntaCargada, leccionCargada) =>
      preguntas.enTransaccion(async (transaction) => {
        const { curso, pregunta, leccion } = await preguntaSinRendir(
          preguntaCargada,
          leccionCargada,
          transaction,
        );
        // En borrador se puede dejar el cuestionario vacío; publicar lo vuelve a exigir.
        if (curso.estado !== 'borrador' && leccion.get('totalPreguntas') === 1) {
          throw errorCuestionarioSinPreguntas(leccion.titulo);
        }
        await preguntas.borrar(pregunta, transaction);
      }),
  };
}
