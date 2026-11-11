import { literal } from 'sequelize';

const TOTALES_DEL_CURSO = [
  [
    literal('(SELECT COUNT(*)::int FROM lecciones AS l WHERE l.curso_id = "Curso".id)'),
    'totalLecciones',
  ],
  [
    literal('(SELECT COUNT(*)::int FROM inscripciones AS i WHERE i.curso_id = "Curso".id)'),
    'totalInscritos',
  ],
];

export function crearRepositorioCursos({ Curso }) {
  return {
    buscarCursoPorId: (id) => Curso.findByPk(id),

    buscarCursoConTotales: (id) =>
      Curso.findByPk(id, { attributes: { include: TOTALES_DEL_CURSO } }),

    crear: (datos) => Curso.create(datos),

    actualizar: (curso, datos) => curso.update(datos),

    listarDelInstructor: ({ instructorId, estado, offset, limit }) => {
      const where = estado ? { instructorId, estado } : { instructorId };
      return Promise.all([
        Curso.findAll({
          where,
          attributes: { include: TOTALES_DEL_CURSO },
          order: [
            ['creadoEn', 'DESC'],
            ['id', 'DESC'],
          ],
          offset,
          limit,
        }),
        Curso.count({ where }),
      ]);
    },
  };
}
