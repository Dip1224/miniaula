import { errorNoEncontrado, MENSAJE_PREGUNTA_NO_ENCONTRADA } from '../../errors/recursos.js';
import { errorCuestionarioRendido, errorCuestionarioSinPreguntas } from '../../errors/reglas.js';
import { crearRepositorioCursos } from '../cursos/cursos.repository.js';
import { crearRepositorioLecciones } from '../lecciones/lecciones.repository.js';
import { crearRepositorioPreguntas } from './preguntas.repository.js';

export function crearServicioPreguntas(modelos) {
  const cursos = crearRepositorioCursos(modelos);
  const lecciones = crearRepositorioLecciones(modelos);
  const preguntas = crearRepositorioPreguntas(modelos);

  return {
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
