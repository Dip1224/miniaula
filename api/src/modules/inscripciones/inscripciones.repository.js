export function crearRepositorioInscripciones({ Inscripcion }) {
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
  };
}
