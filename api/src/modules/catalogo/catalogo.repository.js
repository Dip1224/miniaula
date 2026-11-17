import { literal, Op } from 'sequelize';

const TOTAL_DE_LECCIONES = [
  [
    literal('(SELECT COUNT(*)::int FROM lecciones AS l WHERE l.curso_id = "Curso".id)'),
    'totalLecciones',
  ],
];

const ATRIBUTOS_DEL_CATALOGO = [
  'id',
  'titulo',
  'descripcion',
  'categoria',
  'nivel',
  'estado',
  'creadoEn',
];

function textoLiteralParaLike(q) {
  return `%${q.replaceAll(/[\\%_]/g, (comodin) => `\\${comodin}`)}%`;
}

function filtroDelCatalogo({ categoria, q }) {
  const where = { estado: 'publicado' };
  if (categoria) {
    where.categoria = categoria;
  }
  if (q) {
    where.titulo = { [Op.iLike]: textoLiteralParaLike(q) };
  }
  return where;
}

export function crearRepositorioCatalogo({ Curso, Leccion }) {
  return {
    listarPublicados: ({ categoria, q, offset, limit }) => {
      const where = filtroDelCatalogo({ categoria, q });
      return Promise.all([
        Curso.findAll({
          where,
          attributes: [...ATRIBUTOS_DEL_CATALOGO, ...TOTAL_DE_LECCIONES],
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

    buscarVisible: (id) =>
      Curso.findOne({
        where: { id, estado: { [Op.in]: ['publicado', 'archivado'] } },
        attributes: [...ATRIBUTOS_DEL_CATALOGO, ...TOTAL_DE_LECCIONES],
      }),

    temario: (cursoId) =>
      Leccion.findAll({
        where: { cursoId },
        attributes: ['id', 'titulo', 'tipo', 'orden'],
        order: [['orden', 'ASC']],
      }),
  };
}
