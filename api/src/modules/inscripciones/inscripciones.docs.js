const respuesta = (nombre) => ({ $ref: `#/components/responses/${nombre}` });

export const paths = {
  '/cursos/{id}/inscripcion': {
    post: {
      tags: ['Inscripciones'],
      summary: 'Inscribirse en un curso',
      description:
        'Solo estudiantes. El estudiante sale del token y el body no se usa. Un curso en `borrador` responde 404 igual que uno inexistente; uno `archivado` responde 422 `CURSO_ARCHIVADO`; inscribirse dos veces responde 409 `INSCRIPCION_DUPLICADA`.',
      security: [{ bearerAuth: [] }],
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
        201: {
          description: 'Inscripción creada',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/Inscripcion' },
              example: {
                id: 12,
                cursoId: 3,
                fechaInscripcion: '2026-11-15T14:00:00.000Z',
                completado: false,
              },
            },
          },
        },
        400: respuesta('Validacion'),
        401: respuesta('NoAutenticado'),
        403: respuesta('SinPermiso'),
        404: respuesta('NoEncontrado'),
        409: respuesta('InscripcionDuplicada'),
        422: respuesta('CursoArchivado'),
      },
    },
  },
  '/inscripciones/mias': {
    get: {
      tags: ['Inscripciones'],
      summary: 'Mis cursos: inscripciones del estudiante con su avance',
      description:
        'Solo estudiantes. Devuelve únicamente las inscripciones del usuario del token (RN-08), de la más reciente a la más vieja. Incluye los cursos `archivado` en los que ya estaba inscrito (conservan el acceso). `porcentaje` = lecciones superadas / total de lecciones del curso, entero de 0 a 100 (un curso sin lecciones da 0).',
      security: [{ bearerAuth: [] }],
      parameters: [
        { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
        {
          name: 'limit',
          in: 'query',
          schema: { type: 'integer', minimum: 1, maximum: 50, default: 10 },
        },
      ],
      responses: {
        200: {
          description: 'Página de inscripciones (puede venir vacía)',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['data', 'meta'],
                properties: {
                  data: {
                    type: 'array',
                    items: { $ref: '#/components/schemas/InscripcionDelEstudiante' },
                  },
                  meta: { $ref: '#/components/schemas/MetaPaginacion' },
                },
              },
              example: {
                data: [
                  {
                    id: 12,
                    fechaInscripcion: '2026-11-15T14:00:00.000Z',
                    completado: false,
                    porcentaje: 40,
                    curso: {
                      id: 3,
                      titulo: 'Node desde cero',
                      categoria: 'programacion',
                      nivel: 'basico',
                      estado: 'publicado',
                      totalLecciones: 5,
                    },
                  },
                ],
                meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
              },
            },
          },
        },
        400: respuesta('Validacion'),
        401: respuesta('NoAutenticado'),
        403: respuesta('SinPermiso'),
      },
    },
  },
};
