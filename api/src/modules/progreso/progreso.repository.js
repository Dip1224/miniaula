import { Op } from 'sequelize';

function agruparPor(ids, filas, clave) {
  const grupos = new Map(ids.map((id) => [id, []]));
  for (const fila of filas) {
    grupos.get(fila[clave])?.push(fila);
  }
  return grupos;
}

export function crearRepositorioProgreso({ Inscripcion, Leccion, Progreso }) {
  return {
    buscarInscripcion: (estudianteId, cursoId, transaction) =>
      Inscripcion.findOne({ where: { estudianteId, cursoId }, transaction }),

    async leccionesDeCursos(cursoIds) {
      const filas = await Leccion.findAll({
        where: { cursoId: { [Op.in]: cursoIds } },
        attributes: ['id', 'orden', 'titulo', 'tipo', 'cursoId'],
        order: [
          ['cursoId', 'ASC'],
          ['orden', 'ASC'],
        ],
        raw: true,
      });
      const grupos = agruparPor(cursoIds, filas, 'cursoId');
      for (const [cursoId, lecciones] of grupos) {
        grupos.set(
          cursoId,
          lecciones.map(({ id, orden, titulo, tipo }) => ({ id, orden, titulo, tipo })),
        );
      }
      return grupos;
    },

    async progresosDeInscripciones(inscripcionIds) {
      const filas = await Progreso.findAll({
        where: { inscripcionId: { [Op.in]: inscripcionIds } },
        attributes: ['inscripcionId', 'leccionId', 'completada', 'intentos', 'mejorNota'],
        order: [['leccionId', 'ASC']],
        raw: true,
      });
      const grupos = agruparPor(inscripcionIds, filas, 'inscripcionId');
      for (const [inscripcionId, progresos] of grupos) {
        grupos.set(
          inscripcionId,
          progresos.map(({ leccionId, completada, intentos, mejorNota }) => ({
            leccionId,
            completada,
            intentos,
            mejorNota,
          })),
        );
      }
      return grupos;
    },
  };
}
