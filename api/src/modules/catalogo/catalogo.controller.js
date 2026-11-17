export function crearControladorCatalogo(servicio) {
  return {
    listar: async (req, res) => {
      res.json(await servicio.listar(req.validado.query));
    },

    detalle: async (req, res) => {
      res.json(await servicio.detalle(req.validado.params.id));
    },
  };
}
