export function crearRepositorioInscripciones({ Inscripcion, Curso }) {
  return {
    enTransaccion: (trabajo) => Inscripcion.sequelize.transaction(trabajo),

    existe: async (estudianteId, cursoId, transaction) =>
      (await Inscripcion.findOne({
        where: { estudianteId, cursoId },
        attributes: ['id'],
        transaction,
      })) !== null,

    crear: (estudianteId, cursoId, transaction) =>
      Inscripcion.create({ estudianteId, cursoId }, { transaction }),

    listarDelEstudiante: (estudianteId, { offset, limit }) => {
      const where = { estudianteId };
      return Promise.all([
        Inscripcion.findAll({
          where,
          attributes: ['id', 'cursoId', 'fechaInscripcion'],
          include: [
            {
              model: Curso,
              as: 'curso',
              attributes: ['id', 'titulo', 'categoria', 'nivel', 'estado'],
            },
          ],
          order: [
            ['fechaInscripcion', 'DESC'],
            ['id', 'DESC'],
          ],
          offset,
          limit,
        }),
        Inscripcion.count({ where }),
      ]);
    },
  };
}
