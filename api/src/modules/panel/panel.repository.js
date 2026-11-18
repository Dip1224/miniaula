export function crearRepositorioPanel({ Inscripcion }) {
  return {
    async idsDeInscripciones(cursoId) {
      const filas = await Inscripcion.findAll({
        where: { cursoId },
        attributes: ['id'],
        order: [['id', 'ASC']],
        raw: true,
      });
      return filas.map(({ id }) => id);
    },
  };
}
