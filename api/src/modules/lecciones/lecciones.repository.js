import { literal } from 'sequelize';

const TOTALES_DE_LA_LECCION = [
  [
    literal('(SELECT COUNT(*)::int FROM preguntas AS p WHERE p.leccion_id = "Leccion".id)'),
    'totalPreguntas',
  ],
  [
    literal(
      'EXISTS (SELECT 1 FROM progresos AS pr WHERE pr.leccion_id = "Leccion".id AND pr.intentos > 0)',
    ),
    'rendida',
  ],
];

export function crearRepositorioLecciones({ Leccion, Curso }) {
  return {
    buscarLeccionConCurso: (id) =>
      Leccion.findByPk(id, { include: [{ model: Curso, as: 'curso' }] }),

    listarConTotales: (cursoId) =>
      Leccion.findAll({
        where: { cursoId },
        attributes: { include: TOTALES_DE_LA_LECCION },
        order: [['orden', 'ASC']],
      }),
  };
}
