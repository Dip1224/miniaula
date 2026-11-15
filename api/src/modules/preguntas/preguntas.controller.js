export function crearControladorPreguntas(servicio) {
  return {
    crear: async (req, res) => {
      res.status(201).json(await servicio.crear(req.leccion, req.validado.body));
    },

    actualizar: async (req, res) => {
      res.json(await servicio.actualizar(req.pregunta, req.leccion, req.validado.body));
    },

    borrar: async (req, res) => {
      await servicio.borrar(req.pregunta, req.leccion, req.curso);
      res.status(204).end();
    },
  };
}
