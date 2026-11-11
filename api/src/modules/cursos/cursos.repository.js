export function crearRepositorioCursos({ Curso }) {
  return {
    buscarCursoPorId: (id) => Curso.findByPk(id),
  };
}
