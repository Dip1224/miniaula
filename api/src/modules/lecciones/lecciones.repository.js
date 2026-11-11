export function crearRepositorioLecciones({ Leccion, Curso }) {
  return {
    buscarLeccionConCurso: (id) =>
      Leccion.findByPk(id, { include: [{ model: Curso, as: 'curso' }] }),
  };
}
