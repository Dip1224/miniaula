export function crearControladorPreguntas(servicio) {
  return {
    borrar: async (req, res) => {
      await servicio.borrar(req.pregunta, req.leccion);
      res.status(204).end();
    },
  };
}
