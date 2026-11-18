export function crearControladorPanel(servicio) {
  return {
    resumen: async (req, res) => {
      res.json(await servicio.resumen(req.curso.id));
    },
  };
}
