export function crearControladorAuth(servicio) {
  return {
    registrar: async (req, res) => {
      res.status(201).json(await servicio.registrar(req.validado.body));
    },

    iniciarSesion: async (req, res) => {
      res.json(await servicio.iniciarSesion(req.validado.body));
    },
  };
}
