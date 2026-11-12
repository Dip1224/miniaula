export function crearRepositorioUsuarios({ Usuario }) {
  return {
    buscarPorId: (id) => Usuario.findByPk(id),
    buscarPorEmailConHash: (email) =>
      Usuario.scope('conPasswordHash').findOne({ where: { email } }),
    crear: (datos) => Usuario.create(datos),
  };
}
