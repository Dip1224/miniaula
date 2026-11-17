export function crearRepositorioPreguntas({ Pregunta, Leccion, Curso }) {
  return {
    enTransaccion: (trabajo) => Pregunta.sequelize.transaction(trabajo),

    buscarPreguntaConCurso: (id) =>
      Pregunta.findByPk(id, {
        include: [{ model: Leccion, as: 'leccion', include: [{ model: Curso, as: 'curso' }] }],
      }),

    buscarPregunta: (id, transaction) => Pregunta.findByPk(id, { transaction }),

    borrar: (pregunta, transaction) => pregunta.destroy({ transaction }),
  };
}
