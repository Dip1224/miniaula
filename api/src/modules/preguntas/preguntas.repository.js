export function crearRepositorioPreguntas({ Pregunta, Leccion, Curso }) {
  return {
    buscarPreguntaConCurso: (id) =>
      Pregunta.findByPk(id, {
        include: [{ model: Leccion, as: 'leccion', include: [{ model: Curso, as: 'curso' }] }],
      }),

    borrar: (pregunta) => pregunta.destroy(),
  };
}
