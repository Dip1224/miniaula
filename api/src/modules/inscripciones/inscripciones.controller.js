export function crearControladorInscripciones(servicio) {
  return {
    inscribir: async (req, res) => {
      res.status(201).json(await servicio.inscribir(req.usuario.id, req.validado.params.id));
    },

    listarMias: async (req, res) => {
      res.json(await servicio.listarMias(req.usuario.id, req.validado.query));
    },
  };
}
