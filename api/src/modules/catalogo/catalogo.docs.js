import { CATEGORIAS } from '../../utils/catalogos.js';
import { LARGO_MAXIMO_BUSQUEDA } from './catalogo.schemas.js';

const ref = (nombre) => ({ $ref: `#/components/schemas/${nombre}` });

const respuesta = (nombre) => ({ $ref: `#/components/responses/${nombre}` });

const json = (schema) => ({ content: { 'application/json': { schema } } });

export const paths = {
  '/cursos': {
    get: {
      tags: ['Catálogo'],
      summary: 'Catálogo de cursos publicados',
      description:
        'Público, no necesita sesión. Solo salen los cursos `publicado` (los borradores y archivados no), del más nuevo al más viejo. `q` busca en el título sin distinguir mayúsculas.',
      parameters: [
        { name: 'categoria', in: 'query', schema: { type: 'string', enum: [...CATEGORIAS] } },
        {
          name: 'q',
          in: 'query',
          description: 'Texto a buscar en el título; vacío no filtra',
          schema: { type: 'string', maxLength: LARGO_MAXIMO_BUSQUEDA },
        },
        { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
        {
          name: 'limit',
          in: 'query',
          schema: { type: 'integer', minimum: 1, maximum: 50, default: 10 },
        },
      ],
      responses: {
        200: {
          description: 'Página del catálogo (puede venir vacía)',
          ...json({
            type: 'object',
            required: ['data', 'meta'],
            properties: {
              data: { type: 'array', items: ref('CursoCatalogo') },
              meta: ref('MetaPaginacion'),
            },
          }),
        },
        400: respuesta('Validacion'),
      },
    },
  },
  '/cursos/{id}': {
    get: {
      tags: ['Catálogo'],
      summary: 'Detalle de un curso con su temario',
      description:
        'Público. El temario trae título, tipo y orden de cada lección, sin su contenido, video, nota mínima ni preguntas. Un curso `archivado` se ve (sus inscritos conservan el acceso) pero no admite inscripciones nuevas; uno en `borrador` responde 404.',
      parameters: [
        {
          name: 'id',
          in: 'path',
          required: true,
          description: 'Id del curso',
          schema: { type: 'integer', minimum: 1, maximum: 2147483647 },
        },
      ],
      responses: {
        200: { description: 'Curso con su temario', ...json(ref('CursoDetalle')) },
        400: respuesta('Validacion'),
        404: respuesta('NoEncontrado'),
      },
    },
  },
};
