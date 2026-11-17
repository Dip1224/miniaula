import {
  errorInscripcionDuplicada,
  errorNoEncontrado,
  MENSAJE_CURSO_NO_ENCONTRADO,
} from '../../errors/recursos.js';
import { errorCursoArchivado } from '../../errors/reglas.js';
import { serializarInscripcion } from '../../utils/serializadores.js';
import { crearRepositorioCursos } from '../cursos/cursos.repository.js';
import { crearRepositorioInscripciones } from './inscripciones.repository.js';

export function crearServicioInscripciones(modelos) {
  const cursos = crearRepositorioCursos(modelos);
  const inscripciones = crearRepositorioInscripciones(modelos);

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
  };
}
