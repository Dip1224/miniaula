export function crearControladorInscripciones(servicio) {
  return {
    inscribir: async (req, res) => {
      res.status(201).json(await servicio.inscribir(req.usuario.id, req.validado.params.id));
    },
  };
}
