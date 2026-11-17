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
            'application/json': { schema: { $ref: '#/components/schemas/Inscripcion' } },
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
};
