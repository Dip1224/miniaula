export function crearControladorProgreso(servicio) {
  return {
    leccion: async (req, res) => {
      res.json(await servicio.leccion(req.leccion, req.inscripcion));
    },

    progresoDelCurso: async (req, res) => {
      res.json(await servicio.progresoDelCurso(req.curso, req.inscripcion));
    },
  };
}
