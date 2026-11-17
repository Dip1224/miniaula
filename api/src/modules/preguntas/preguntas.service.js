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

  async function leccionSinRendir(id) {
    const leccion = await lecciones.buscarConTotales(id);
    if (!leccion) {
      throw errorNoEncontrado(MENSAJE_LECCION_NO_ENCONTRADA);
    }
    if (leccion.get('rendida')) {
      throw errorCuestionarioRendido('no se pueden cambiar sus preguntas');
    }
    return leccion;
  }

  return {
    async crear(leccionCargada, datos) {
      const leccion = await leccionSinRendir(leccionCargada.id);
      if (leccion.tipo !== 'cuestionario') {
        throw errorLeccionNoEsCuestionario();
      }
      return serializarPregunta(await preguntas.crear({ ...datos, leccionId: leccion.id }));
    },

    async actualizar(pregunta, leccion, datos) {
      await leccionSinRendir(leccion.id);
      return serializarPregunta(await preguntas.actualizar(pregunta, datos));
    },

    borrar(preguntaCargada, leccionCargada) {
      return preguntas.enTransaccion(async (transaction) => {
        const curso = await cursos.bloquearCurso(leccionCargada.cursoId, transaction);
        const pregunta = curso && (await preguntas.buscarPregunta(preguntaCargada.id, transaction));
        if (!pregunta) {
          throw errorNoEncontrado(MENSAJE_PREGUNTA_NO_ENCONTRADA);
        }
        const leccion = await lecciones.buscarConTotales(pregunta.leccionId, transaction);
        if (leccion.get('rendida')) {
          throw errorCuestionarioRendido('no se pueden cambiar sus preguntas');
        }
        // En borrador se puede dejar el cuestionario vacío; publicar lo vuelve a exigir.
        if (curso.estado !== 'borrador' && leccion.get('totalPreguntas') === 1) {
          throw errorCuestionarioSinPreguntas(leccion.titulo);
        }
        await preguntas.borrar(pregunta, transaction);
      });
    },
  };
}
