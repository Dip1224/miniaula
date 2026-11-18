import { Op } from 'sequelize';

function agruparPor(ids, filas, clave) {
  const grupos = new Map(ids.map((id) => [id, []]));
  for (const fila of filas) {
    grupos.get(fila[clave])?.push(fila);
  }
  return grupos;
}

export function crearRepositorioProgreso({ Inscripcion, Leccion, Pregunta, Progreso }) {
  return {
    buscarInscripcion: (estudianteId, cursoId, transaction) =>
      Inscripcion.findOne({ where: { estudianteId, cursoId }, transaction }),

    enTransaccion: (trabajo) => Progreso.sequelize.transaction(trabajo),

    async leccionesDeCursos(cursoIds, transaction) {
      const filas = await Leccion.findAll({
        where: { cursoId: { [Op.in]: cursoIds } },
        attributes: ['id', 'orden', 'titulo', 'tipo', 'cursoId'],
        order: [
          ['cursoId', 'ASC'],
          ['orden', 'ASC'],
        ],
        raw: true,
        transaction,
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

    async progresosDeInscripciones(inscripcionIds, transaction) {
      const filas = await Progreso.findAll({
        where: { inscripcionId: { [Op.in]: inscripcionIds } },
        attributes: ['inscripcionId', 'leccionId', 'completada', 'intentos', 'mejorNota'],
        order: [['leccionId', 'ASC']],
        raw: true,
        transaction,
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

    // Con el curso bloqueado: nadie más escribe el progreso de esta inscripción a la vez.
    async marcarCompletada(inscripcionId, leccionId, transaction) {
      const [filas] = await Progreso.update(
        { completada: true },
        { where: { inscripcionId, leccionId }, transaction },
      );
      if (filas === 0) {
        await Progreso.create({ inscripcionId, leccionId, completada: true }, { transaction });
      }
    },

    buscarLeccion: (id, transaction) => Leccion.findByPk(id, { transaction }),

    // Con la respuesta correcta: solo para calificar, nunca se serializa.
    preguntasParaCalificar: (leccionId, transaction) =>
      Pregunta.scope('conRespuesta').findAll({
        where: { leccionId },
        attributes: ['id', 'opciones', 'indiceCorrecto'],
        raw: true,
        transaction,
      }),

    // Con el curso bloqueado, como marcarCompletada.
    async guardarIntento(
      inscripcionId,
      leccionId,
      { intentos, mejorNota, completada },
      transaction,
    ) {
      const datos = { intentos, mejorNota, completada };
      const [filas] = await Progreso.update(datos, {
        where: { inscripcionId, leccionId },
        transaction,
      });
      if (filas === 0) {
        await Progreso.create({ inscripcionId, leccionId, ...datos }, { transaction });
      }
    },

    marcarInscripcionCompletada: (inscripcionId, completado, transaction) =>
      Inscripcion.update({ completado }, { where: { id: inscripcionId }, transaction }),
  };
}
