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

export function crearRepositorioCursos({ Curso, Inscripcion }) {
  return {
    enTransaccion: (trabajo) => Curso.sequelize.transaction(trabajo),

    buscarCursoPorId: (id) => Curso.findByPk(id),

    bloquearCurso: (id, transaction) =>
      Curso.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE }),

    reabrirInscripciones: (cursoId, transaction) =>
      Inscripcion.update(
        { completado: false },
        { where: { cursoId, completado: true }, transaction },
      ),

    tieneInscritos: async (cursoId, transaction) =>
      (await Inscripcion.findOne({ where: { cursoId }, attributes: ['id'], transaction })) !== null,

    cambiarEstado: (curso, estado, transaction) => curso.update({ estado }, { transaction }),

    borrar: (curso, transaction) => curso.destroy({ transaction }),

    buscarCursoConTotales: (id, transaction) =>
      Curso.findByPk(id, { attributes: { include: TOTALES_DEL_CURSO }, transaction }),

    crear: (datos) => Curso.create(datos),

    actualizar: (curso, datos, transaction) => curso.update(datos, { transaction }),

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
