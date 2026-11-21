import { errorLeccionBloqueada } from '../../errors/acceso.js';
import { errorNoEncontrado, MENSAJE_LECCION_NO_ENCONTRADA } from '../../errors/recursos.js';
import { estadoDeLecciones, resumenDeIntentos } from '../../utils/acceso.js';
import {
  serializarLeccionEstudiante,
  serializarProgresoCurso,
} from '../../utils/serializadores.js';
import { crearRepositorioPreguntas } from '../preguntas/preguntas.repository.js';
import { crearRepositorioProgreso } from './progreso.repository.js';

export function crearServicioProgreso(modelos) {
  const progreso = crearRepositorioProgreso(modelos);
  const preguntas = crearRepositorioPreguntas(modelos);

  // Lecciones del curso, progresos de la inscripción y el estado de cada lección (por orden). Las lecturas no
  // bloquean el curso.
  async function avanceDe(cursoId, inscripcionId) {
    const [leccionesPorCurso, progresosPorInscripcion] = await Promise.all([
      progreso.leccionesDeCursos([cursoId]),
      progreso.progresosDeInscripciones([inscripcionId]),
    ]);
    const lecciones = new Map(leccionesPorCurso.get(cursoId).map((l) => [l.id, l]));
    const progresos = new Map(
      progresosPorInscripcion.get(inscripcionId).map((p) => [p.leccionId, p]),
    );
    const estado = estadoDeLecciones([...lecciones.values()], [...progresos.values()]);
    return { lecciones, progresos, estado };
  }

  return {
    // RN-01: una lección bloqueada no se abre; el mensaje nombra la anterior por orden.
    async leccion(leccion, inscripcion) {
      const { lecciones, progresos, estado } = await avanceDe(leccion.cursoId, inscripcion.id);
      const indice = estado.lecciones.findIndex((l) => l.id === leccion.id);
      if (indice === -1) {
        throw errorNoEncontrado(MENSAJE_LECCION_NO_ENCONTRADA);
      }
      if (estado.lecciones[indice].estado === 'bloqueada') {
        throw errorLeccionBloqueada(lecciones.get(estado.lecciones[indice - 1].id).titulo);
      }

      const propio = progresos.get(leccion.id);
      if (leccion.tipo === 'contenido') {
        return serializarLeccionEstudiante(leccion, { completada: propio?.completada === true });
      }
      return serializarLeccionEstudiante(leccion, {
        preguntas: await preguntas.listarDeLeccion(leccion.id),
        intentos: resumenDeIntentos(propio, leccion.notaMinima),
      });
    },

    // RN-08: el progreso de la inscripción del token, sin contenido de ninguna lección.
    async progresoDelCurso(curso, inscripcion) {
      const { lecciones, progresos, estado } = await avanceDe(curso.id, inscripcion.id);
      return serializarProgresoCurso(curso, {
        porcentaje: estado.porcentaje,
        completado: estado.completado,
        lecciones: estado.lecciones.map(({ id, estado: estadoLeccion }) => {
          const leccion = lecciones.get(id);
          const esCuestionario = leccion.tipo === 'cuestionario';
          const propio = progresos.get(id);
          return {
            ...leccion,
            estado: estadoLeccion,
            intentos: esCuestionario ? (propio?.intentos ?? 0) : null,
            mejorNota: esCuestionario ? (propio?.mejorNota ?? null) : null,
          };
        }),
      });
    },
  };
}
