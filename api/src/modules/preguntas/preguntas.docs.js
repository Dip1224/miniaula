const seguridad = [{ bearerAuth: [] }];

const respuesta = (nombre) => ({ $ref: `#/components/responses/${nombre}` });

export const paths = {
  '/preguntas/{id}': {
    delete: {
      tags: ['Preguntas del instructor'],
      summary: 'Borra una pregunta de una lección propia',
      description:
        'Con estudiantes que ya rindieron el cuestionario responde `CURSO_CON_AVANCE`. En un curso publicado o archivado no se puede borrar la última pregunta de un cuestionario (`CUESTIONARIO_SIN_PREGUNTAS`); en borrador sí.',
      security: seguridad,
      parameters: [
        {
          name: 'id',
          in: 'path',
          required: true,
          description: 'Id de la pregunta',
          schema: { type: 'integer', minimum: 1, maximum: 2147483647 },
        },
      ],
      responses: {
        204: { description: 'Pregunta borrada' },
        400: respuesta('Validacion'),
        401: respuesta('NoAutenticado'),
        403: respuesta('SinPermiso'),
        404: respuesta('PreguntaNoEncontrada'),
        422: respuesta('PreguntaNoBorrable'),
      },
    },
  },
};
