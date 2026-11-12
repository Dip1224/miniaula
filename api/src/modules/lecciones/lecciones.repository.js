import { literal, Op } from 'sequelize';

const SIN_PREGUNTAS = literal(
  'NOT EXISTS (SELECT 1 FROM preguntas AS p WHERE p.leccion_id = "Leccion".id)',
);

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

    listarConTotales: (cursoId, transaction) =>
      Leccion.findAll({
        where: { cursoId },
        attributes: { include: TOTALES_DE_LA_LECCION },
        order: [['orden', 'ASC']],
        transaction,
      }),

    listarOrden: (cursoId, transaction) =>
      Leccion.findAll({ where: { cursoId }, attributes: ['id', 'orden'], transaction }),

    // La unicidad (curso_id, orden) se comprueba al confirmar: así se pueden mover las lecciones
    // de a una sin chocar con el orden que otra todavía tiene.
    diferirOrdenUnico: (transaction) =>
      Leccion.sequelize.query('SET CONSTRAINTS lecciones_curso_orden_unico DEFERRED', {
        transaction,
      }),

    cambiarOrden: (id, orden, transaction) =>
      Leccion.update({ orden }, { where: { id }, transaction }),

    buscarConTotales: (id, transaction) =>
      Leccion.findByPk(id, { attributes: { include: TOTALES_DE_LA_LECCION }, transaction }),

    ordenMaximo: async (cursoId, transaction) =>
      (await Leccion.max('orden', { where: { cursoId }, transaction })) ?? 0,

    crear: (datos, transaction) => Leccion.create(datos, { transaction }),

    actualizar: (leccion, datos, transaction) => leccion.update(datos, { transaction }),

    borrar: (leccion, transaction) => leccion.destroy({ transaction }),

    cerrarHueco: (cursoId, orden, transaction) =>
      Leccion.update(
        { orden: literal('orden - 1') },
        { where: { cursoId, orden: { [Op.gt]: orden } }, transaction },
      ),

    contarDelCurso: (cursoId, transaction) => Leccion.count({ where: { cursoId }, transaction }),

    primerCuestionarioSinPreguntas: (cursoId, transaction) =>
      Leccion.findOne({
        where: {
          cursoId,
          tipo: 'cuestionario',
          [Op.and]: [SIN_PREGUNTAS],
        },
        order: [['orden', 'ASC']],
        transaction,
      }),
  };
}
