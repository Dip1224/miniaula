export function crearControladorCursos(servicio) {
  return {
    crear: async (req, res) => {
      res.status(201).json(await servicio.crear(req.usuario.id, req.validado.body));
    },

    actualizar: async (req, res) => {
      res.json(await servicio.actualizar(req.curso, req.validado.body));
    },

    listar: async (req, res) => {
      res.json(await servicio.listarDelInstructor(req.usuario.id, req.validado.query));
    },

    detalle: async (req, res) => {
      res.json(await servicio.detalle(req.curso.id));
    },
  };
}
