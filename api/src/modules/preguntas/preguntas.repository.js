export function crearRepositorioPreguntas({ Pregunta, Leccion, Curso }) {
  return {
    enTransaccion: (trabajo) => Pregunta.sequelize.transaction(trabajo),

    buscarPreguntaConCurso: (id) =>
      Pregunta.findByPk(id, {
        include: [{ model: Leccion, as: 'leccion', include: [{ model: Curso, as: 'curso' }] }],
      }),

    buscarPregunta: (id, transaction) => Pregunta.findByPk(id, { transaction }),

    listarDeLeccion: (leccionId) =>
      Pregunta.findAll({ where: { leccionId }, order: [['id', 'ASC']] }),

    crear: (datos, transaction) => Pregunta.create(datos, { transaction }),

    actualizar: (pregunta, datos, transaction) => pregunta.update(datos, { transaction }),

    borrar: (pregunta, transaction) => pregunta.destroy({ transaction }),
  };
}
