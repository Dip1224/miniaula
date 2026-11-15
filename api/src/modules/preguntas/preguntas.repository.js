export function crearRepositorioPreguntas({ Pregunta, Leccion, Curso }) {
  return {
    buscarPreguntaConCurso: (id) =>
      Pregunta.findByPk(id, {
        include: [{ model: Leccion, as: 'leccion', include: [{ model: Curso, as: 'curso' }] }],
      }),

    listarDeLeccion: (leccionId) =>
      Pregunta.findAll({ where: { leccionId }, order: [['id', 'ASC']] }),

    crear: (datos) => Pregunta.create(datos),

    actualizar: (pregunta, datos) => pregunta.update(datos),

    borrar: (pregunta) => pregunta.destroy(),
  };
}
