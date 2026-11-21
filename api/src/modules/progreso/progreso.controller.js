export function crearControladorProgreso(servicio) {
  return {
    leccion: async (req, res) => {
      res.json(await servicio.leccion(req.leccion, req.inscripcion));
    },

    progresoDelCurso: async (req, res) => {
      res.json(await servicio.progresoDelCurso(req.curso, req.inscripcion));
    },

    completar: async (req, res) => {
      res.json(await servicio.completar(req.leccion, req.inscripcion));
    },

    rendir: async (req, res) => {
      res.status(201).json(await servicio.rendir(req.leccion, req.inscripcion, req.validado.body));
    },
  };
}
