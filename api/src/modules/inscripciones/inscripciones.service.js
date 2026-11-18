import {
  errorInscripcionDuplicada,
  errorNoEncontrado,
  MENSAJE_CURSO_NO_ENCONTRADO,
} from '../../errors/recursos.js';
import { errorCursoArchivado } from '../../errors/reglas.js';
import { estadoDeLecciones } from '../../utils/acceso.js';
import { aOffset, respuestaPaginada } from '../../utils/paginacion.js';
import {
  serializarInscripcion,
  serializarInscripcionDelEstudiante,
} from '../../utils/serializadores.js';
import { crearRepositorioCursos } from '../cursos/cursos.repository.js';
import { crearRepositorioProgreso } from '../progreso/progreso.repository.js';
import { crearRepositorioInscripciones } from './inscripciones.repository.js';

export function crearServicioInscripciones(modelos) {
  const cursos = crearRepositorioCursos(modelos);
  const inscripciones = crearRepositorioInscripciones(modelos);
  const progreso = crearRepositorioProgreso(modelos);

  return {
    inscribir: (estudianteId, cursoId) =>
      inscripciones.enTransaccion(async (transaction) => {
        const curso = await cursos.bloquearCurso(cursoId, transaction);
        if (!curso || curso.estado === 'borrador') {
          throw errorNoEncontrado(MENSAJE_CURSO_NO_ENCONTRADO);
        }
        if (curso.estado === 'archivado') {
          throw errorCursoArchivado();
        }
        if (await inscripciones.existe(estudianteId, cursoId, transaction)) {
          throw errorInscripcionDuplicada();
        }
        return serializarInscripcion(await inscripciones.crear(estudianteId, cursoId, transaction));
      }),

    // Las lecciones y los progresos de toda la página salen en dos consultas, sin N+1.
    async listarMias(estudianteId, { page, limit }) {
      const [filas, total] = await inscripciones.listarDelEstudiante(
        estudianteId,
        aOffset({ page, limit }),
      );
      if (filas.length === 0) {
        return respuestaPaginada([], total, { page, limit });
      }
      const [leccionesPorCurso, progresosPorInscripcion] = await Promise.all([
        progreso.leccionesDeCursos(filas.map((fila) => fila.cursoId)),
        progreso.progresosDeInscripciones(filas.map((fila) => fila.id)),
      ]);
      const data = filas.map((fila) => {
        const lecciones = leccionesPorCurso.get(fila.cursoId);
        const { porcentaje, completado } = estadoDeLecciones(
          lecciones,
          progresosPorInscripcion.get(fila.id),
        );
        return serializarInscripcionDelEstudiante(fila, {
          totalLecciones: lecciones.length,
          porcentaje,
          completado,
        });
      });
      return respuestaPaginada(data, total, { page, limit });
    },
  };
}
