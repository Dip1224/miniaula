export function crearRepositorioUsuarios({ Usuario }) {
  return {
    buscarPorId: (id) => Usuario.findByPk(id),
  };
}
