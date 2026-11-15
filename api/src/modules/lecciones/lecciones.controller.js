export function crearControladorLecciones(servicio) {
  return {
    detalle: async (req, res) => {
      res.json(await servicio.detalle(req.leccion));
    },

    crear: async (req, res) => {
      res.status(201).json(await servicio.crear(req.curso.id, req.validado.body));
    },

    actualizar: async (req, res) => {
      res.json(await servicio.actualizar(req.leccion, req.validado.body));
    },

    borrar: async (req, res) => {
      await servicio.borrar(req.leccion);
      res.status(204).end();
    },

    reordenar: async (req, res) => {
      res.json(await servicio.reordenar(req.curso.id, req.validado.body.orden));
    },
  };
}
