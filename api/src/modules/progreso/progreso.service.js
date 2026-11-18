import { errorLeccionBloqueada, errorNoInscrito } from '../../errors/acceso.js';
import { errorNoEncontrado, MENSAJE_LECCION_NO_ENCONTRADA } from '../../errors/recursos.js';
import { errorLeccionNoEsContenido } from '../../errors/reglas.js';
import { estadoDeLecciones, resumenDeIntentos } from '../../utils/acceso.js';
import {
  serializarLeccionEstudiante,
  serializarProgresoCurso,
} from '../../utils/serializadores.js';
import { crearRepositorioCursos } from '../cursos/cursos.repository.js';
import { crearRepositorioPreguntas } from '../preguntas/preguntas.repository.js';
import { crearRepositorioProgreso } from './progreso.repository.js';

export function crearServicioProgreso(modelos) {
  const cursos = crearRepositorioCursos(modelos);
  const progreso = crearRepositorioProgreso(modelos);
  const preguntas = crearRepositorioPreguntas(modelos);

  // Lecciones del curso, progresos de la inscripción y el estado de cada lección (por orden). Las lecturas no
  // bloquean el curso; las escrituras lo llaman con la transacción que ya tiene el bloqueo.
  async function avanceDe(cursoId, inscripcionId, transaction) {
    const [leccionesPorCurso, progresosPorInscripcion] = await Promise.all([
      progreso.leccionesDeCursos([cursoId], transaction),
      progreso.progresosDeInscripciones([inscripcionId], transaction),
    ]);
    const lecciones = new Map(leccionesPorCurso.get(cursoId).map((l) => [l.id, l]));
    const progresos = new Map(
      progresosPorInscripcion.get(inscripcionId).map((p) => [p.leccionId, p]),
    );
    const estado = estadoDeLecciones([...lecciones.values()], [...progresos.values()]);
    return { lecciones, progresos, estado };
  }

  // RN-01: una lección bloqueada no se abre ni se completa; el mensaje nombra la anterior por orden.
  function exigirDesbloqueada(leccionId, { lecciones, estado }) {
    const indice = estado.lecciones.findIndex((l) => l.id === leccionId);
    if (indice === -1) {
      throw errorNoEncontrado(MENSAJE_LECCION_NO_ENCONTRADA);
    }
    if (estado.lecciones[indice].estado === 'bloqueada') {
      throw errorLeccionBloqueada(lecciones.get(estado.lecciones[indice - 1].id).titulo);
    }
  }

  return {
    async leccion(leccion, inscripcion) {
      const avance = await avanceDe(leccion.cursoId, inscripcion.id);
      exigirDesbloqueada(leccion.id, avance);

      const propio = avance.progresos.get(leccion.id);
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

    // Bajo el bloqueo del curso: se relee todo después de tomarlo (otra escritura pudo cambiar lecciones o progreso
    // mientras esperaba). Orden: bloqueada (403) → tipo (422) → escribir. Idempotente: completada ya, no escribe.
    completar: (leccionCargada, inscripcionCargada) =>
      progreso.enTransaccion(async (transaction) => {
        const curso = await cursos.bloquearCurso(leccionCargada.cursoId, transaction);
        if (!curso || curso.estado === 'borrador') {
          throw errorNoEncontrado(MENSAJE_LECCION_NO_ENCONTRADA);
        }
        const inscripcion = await progreso.buscarInscripcion(
          inscripcionCargada.estudianteId,
          curso.id,
          transaction,
        );
        if (!inscripcion) {
          throw errorNoInscrito();
        }

        const avance = await avanceDe(curso.id, inscripcion.id, transaction);
        exigirDesbloqueada(leccionCargada.id, avance);
        if (avance.lecciones.get(leccionCargada.id).tipo !== 'contenido') {
          throw errorLeccionNoEsContenido();
        }

        const propio = avance.progresos.get(leccionCargada.id);
        if (propio?.completada !== true) {
          await progreso.marcarCompletada(inscripcion.id, leccionCargada.id, transaction);
        }
        const progresos = [
          ...[...avance.progresos.values()].filter((p) => p.leccionId !== leccionCargada.id),
          { leccionId: leccionCargada.id, completada: true },
        ];
        const { porcentaje, completado } = estadoDeLecciones(
          [...avance.lecciones.values()],
          progresos,
        );
        if (inscripcion.completado !== completado) {
          await progreso.marcarInscripcionCompletada(inscripcion.id, completado, transaction);
        }
        return {
          leccionId: leccionCargada.id,
          completada: true,
          porcentaje,
          cursoCompletado: completado,
        };
      }),
  };
}
