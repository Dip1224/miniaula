import { ESTADOS_CURSO } from '../../utils/catalogos.js';

const seguridad = [{ bearerAuth: [] }];

const parametroId = {
  name: 'id',
  in: 'path',
  required: true,
  description: 'Id del curso',
  schema: { type: 'integer', minimum: 1, maximum: 2147483647 },
};

const json = (schema, example) => ({ content: { 'application/json': { schema, example } } });

const entrada = {
  titulo: 'Node desde cero',
  descripcion: 'Un curso corto para empezar con Node',
  categoria: 'programacion',
  nivel: 'basico',
};
const curso = {
  id: 3,
  ...entrada,
  estado: 'borrador',
  creadoEn: '2026-11-15T14:00:00.000Z',
  totalLecciones: 0,
  totalInscritos: 0,
};
const lecciones = [
  {
    id: 1,
    titulo: 'Qué es Node',
    tipo: 'contenido',
    orden: 1,
    contenido: 'Node ejecuta JavaScript fuera del navegador.',
    videoUrl: 'https://miniaula.test/videos/que-es-node',
    notaMinima: null,
    totalPreguntas: 0,
    rendida: false,
  },
  {
    id: 2,
    titulo: 'Primer cuestionario',
    tipo: 'cuestionario',
    orden: 2,
    contenido: null,
    videoUrl: null,
    notaMinima: 70,
    totalPreguntas: 3,
    rendida: false,
  },
];
const publicado = { ...curso, estado: 'publicado', totalLecciones: lecciones.length };

const ref = (nombre) => ({ $ref: `#/components/schemas/${nombre}` });

const respuesta = (nombre) => ({ $ref: `#/components/responses/${nombre}` });

const errores = {
  401: respuesta('NoAutenticado'),
  403: respuesta('SinPermiso'),
};

const erroresConId = {
  400: respuesta('Validacion'),
  ...errores,
  404: respuesta('NoEncontrado'),
};

export const paths = {
  '/cursos': {
    post: {
      tags: ['Cursos del instructor'],
      summary: 'Crea un curso en borrador',
      description: 'El dueño es el usuario del token. Siempre nace en `borrador`.',
      security: seguridad,
      requestBody: { required: true, ...json(ref('CursoEntrada'), entrada) },
      responses: {
        201: { description: 'Curso creado', ...json(ref('CursoInstructor'), curso) },
        400: respuesta('Validacion'),
        ...errores,
      },
    },
  },
  '/cursos/{id}': {
    put: {
      tags: ['Cursos del instructor'],
      summary: 'Edita un curso propio',
      description:
        'Reemplaza título, descripción, categoría y nivel. Se puede en cualquier estado.',
      security: seguridad,
      parameters: [parametroId],
      requestBody: {
        required: true,
        ...json(ref('CursoEntrada'), { ...entrada, titulo: 'Node desde cero, edición 2' }),
      },
      responses: {
        200: {
          description: 'Curso editado',
          ...json(ref('CursoInstructor'), { ...curso, titulo: 'Node desde cero, edición 2' }),
        },
        ...erroresConId,
      },
    },
    delete: {
      tags: ['Cursos del instructor'],
      summary: 'Borra un curso propio',
      description:
        'Borra también sus lecciones y preguntas. Con estudiantes inscritos responde 422 `CURSO_CON_INSCRITOS`: hay que archivarlo.',
      security: seguridad,
      parameters: [parametroId],
      responses: {
        204: { description: 'Curso borrado' },
        ...erroresConId,
        422: respuesta('CursoConInscritos'),
      },
    },
  },
  '/cursos/{id}/estado': {
    patch: {
      tags: ['Cursos del instructor'],
      summary: 'Publica o archiva un curso propio',
      description:
        'Se publica desde borrador o archivado, y se archiva desde publicado. Pedir el estado que ya tiene no cambia nada. Para publicar hace falta al menos una lección (`CURSO_SIN_LECCIONES`) y que cada cuestionario tenga preguntas (`CUESTIONARIO_SIN_PREGUNTAS`). Otra transición responde `TRANSICION_INVALIDA`.',
      security: seguridad,
      parameters: [parametroId],
      requestBody: { required: true, ...json(ref('EstadoEntrada'), { estado: 'publicado' }) },
      responses: {
        200: {
          description: 'Curso con su estado nuevo',
          ...json(ref('CursoInstructor'), publicado),
        },
        ...erroresConId,
        422: respuesta('ReglaDeNegocio'),
      },
    },
  },
  '/instructor/cursos': {
    get: {
      tags: ['Cursos del instructor'],
      summary: 'Lista los cursos propios',
      description: 'Del más nuevo al más viejo.',
      security: seguridad,
      parameters: [
        { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
        {
          name: 'limit',
          in: 'query',
          schema: { type: 'integer', minimum: 1, maximum: 50, default: 10 },
        },
        { name: 'estado', in: 'query', schema: { type: 'string', enum: [...ESTADOS_CURSO] } },
      ],
      responses: {
        200: {
          description: 'Página de cursos propios',
          ...json(
            {
              type: 'object',
              required: ['data', 'meta'],
              properties: {
                data: { type: 'array', items: ref('CursoInstructor') },
                meta: ref('MetaPaginacion'),
              },
            },
            { data: [publicado], meta: { page: 1, limit: 10, total: 1, totalPages: 1 } },
          ),
        },
        400: respuesta('Validacion'),
        ...errores,
      },
    },
  },
  '/instructor/cursos/{id}': {
    get: {
      tags: ['Cursos del instructor'],
      summary: 'Detalle de un curso propio con sus lecciones',
      description: 'Las lecciones salen ordenadas por `orden`.',
      security: seguridad,
      parameters: [parametroId],
      responses: {
        200: {
          description: 'Curso con sus lecciones',
          ...json(ref('CursoInstructorDetalle'), { ...publicado, lecciones }),
        },
        ...erroresConId,
      },
    },
  },
};
