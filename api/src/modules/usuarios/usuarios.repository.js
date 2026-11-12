export function crearRepositorioUsuarios({ Usuario }) {
  return {
    buscarPorId: (id) => Usuario.findByPk(id),
    buscarPorIdConHash: (id) => Usuario.scope('conPasswordHash').findByPk(id),
    buscarPorEmailConHash: (email) =>
      Usuario.scope('conPasswordHash').findOne({ where: { email } }),
    crear: (datos) => Usuario.create(datos),
    actualizar: (usuario, datos) => usuario.update(datos),
  };
}
