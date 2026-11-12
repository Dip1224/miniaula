export function crearControladorUsuarios(servicio) {
  return {
    obtenerPerfil: async (req, res) => {
      res.json(await servicio.obtenerPerfil(req.usuario.id));
    },

    actualizarPerfil: async (req, res) => {
      res.json(await servicio.actualizarPerfil(req.usuario.id, req.validado.body));
    },
  };
}
