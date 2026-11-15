import { errorNoEncontrado, MENSAJE_LECCION_NO_ENCONTRADA } from '../../errors/recursos.js';
import { errorCuestionarioRendido, errorCuestionarioSinPreguntas } from '../../errors/reglas.js';
import { crearRepositorioLecciones } from '../lecciones/lecciones.repository.js';
import { crearRepositorioPreguntas } from './preguntas.repository.js';

export function crearServicioPreguntas(modelos) {
  const lecciones = crearRepositorioLecciones(modelos);
  const preguntas = crearRepositorioPreguntas(modelos);

  return {
    async borrar(pregunta, leccionCargada, curso) {
      const leccion = await lecciones.buscarConTotales(leccionCargada.id);
      if (!leccion) {
        throw errorNoEncontrado(MENSAJE_LECCION_NO_ENCONTRADA);
      }
      if (leccion.get('rendida')) {
        throw errorCuestionarioRendido('no se pueden cambiar sus preguntas');
      }
      // En borrador se puede dejar el cuestionario vacío; publicar lo vuelve a exigir.
      if (curso.estado !== 'borrador' && leccion.get('totalPreguntas') === 1) {
        throw errorCuestionarioSinPreguntas(leccion.titulo);
      }
      await preguntas.borrar(pregunta);
    },
  };
}
