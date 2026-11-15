export function crearControladorPreguntas(servicio) {
  return {
    borrar: async (req, res) => {
      await servicio.borrar(req.pregunta, req.leccion, req.curso);
      res.status(204).end();
    },
  };
}
