const seguridad = [{ bearerAuth: [] }];

const parametroId = (description) => ({
  name: 'id',
  in: 'path',
  required: true,
  description,
  schema: { type: 'integer', minimum: 1, maximum: 2147483647 },
});

const json = (schema, example) => ({ content: { 'application/json': { schema, example } } });

const entrada = {
  enunciado: '¿Qué archivo describe las dependencias del proyecto?',
  opciones: ['package.json', 'index.js', '.env'],
  indiceCorrecto: 0,
};
// La respuesta nunca trae `indiceCorrecto`.
const pregunta = { id: 3, enunciado: entrada.enunciado, opciones: entrada.opciones };
const editada = {
  ...entrada,
  enunciado: '¿Qué archivo lista las dependencias de un proyecto Node?',
};

const ref = (nombre) => ({ $ref: `#/components/schemas/${nombre}` });

const respuesta = (nombre) => ({ $ref: `#/components/responses/${nombre}` });

export const paths = {
  '/lecciones/{id}/preguntas': {
    post: {
      tags: ['Preguntas del instructor'],
      summary: 'Agrega una pregunta a un cuestionario propio',
      description:
        '`indiceCorrecto` es la posición (desde 0) de la opción correcta y nunca vuelve en ninguna respuesta. Si la lección no es un cuestionario responde `LECCION_NO_ES_CUESTIONARIO`; si ya fue rendido, `CURSO_CON_AVANCE`.',
      security: seguridad,
      parameters: [parametroId('Id de la lección')],
      requestBody: { required: true, ...json(ref('PreguntaEntrada'), entrada) },
      responses: {
        201: { description: 'Pregunta creada', ...json(ref('Pregunta'), pregunta) },
        400: respuesta('Validacion'),
        401: respuesta('NoAutenticado'),
        403: respuesta('SinPermiso'),
        404: respuesta('LeccionNoEncontrada'),
        422: respuesta('PreguntaNoCreable'),
      },
    },
  },
  '/preguntas/{id}': {
    put: {
      tags: ['Preguntas del instructor'],
      summary: 'Edita una pregunta propia',
      description:
        'Reemplaza enunciado, opciones e `indiceCorrecto` (se envían siempre completos). Con estudiantes que ya rindieron el cuestionario responde `CURSO_CON_AVANCE`.',
      security: seguridad,
      parameters: [parametroId('Id de la pregunta')],
      requestBody: { required: true, ...json(ref('PreguntaEntrada'), editada) },
      responses: {
        200: {
          description: 'Pregunta editada',
          ...json(ref('Pregunta'), {
            id: 3,
            enunciado: editada.enunciado,
            opciones: editada.opciones,
          }),
        },
        400: respuesta('Validacion'),
        401: respuesta('NoAutenticado'),
        403: respuesta('SinPermiso'),
        404: respuesta('PreguntaNoEncontrada'),
        422: respuesta('PreguntaNoEditable'),
      },
    },
    delete: {
      tags: ['Preguntas del instructor'],
      summary: 'Borra una pregunta de una lección propia',
      description:
        'Con estudiantes que ya rindieron el cuestionario responde `CURSO_CON_AVANCE`. En un curso publicado o archivado no se puede borrar la última pregunta de un cuestionario (`CUESTIONARIO_SIN_PREGUNTAS`); en borrador sí.',
      security: seguridad,
      parameters: [parametroId('Id de la pregunta')],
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
