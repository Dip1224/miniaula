const seguridad = [{ bearerAuth: [] }];

const parametroId = (description) => ({
  name: 'id',
  in: 'path',
  required: true,
  description,
  schema: { type: 'integer', minimum: 1, maximum: 2147483647 },
});

const json = (schema) => ({ content: { 'application/json': { schema } } });

const ref = (nombre) => ({ $ref: `#/components/schemas/${nombre}` });

const respuesta = (nombre) => ({ $ref: `#/components/responses/${nombre}` });

export const paths = {
  '/lecciones/{id}': {
    get: {
      tags: ['Aprendizaje'],
      summary: 'Abre una lección de un curso en el que el estudiante está inscrito',
      description:
        'Solo estudiantes inscritos. La primera lección siempre está disponible; las demás se abren cuando la anterior (por `orden`) está completada, y si no responde 403 `LECCION_BLOQUEADA`. Un cuestionario cuenta como completado solo si se aprobó. Un cuestionario trae sus preguntas (`id`, `enunciado`, `opciones`) sin la respuesta correcta, los intentos usados y restantes (máximo 3), la mejor nota y `aprobado` (`mejorNota ≥ notaMinima`). Un curso en borrador responde 404; uno archivado sigue abierto para quien ya estaba inscrito.',
      security: seguridad,
      parameters: [parametroId('Id de la lección')],
      responses: {
        200: {
          description: 'Lección de contenido o cuestionario',
          ...json(ref('LeccionEstudiante')),
        },
        400: respuesta('Validacion'),
        401: respuesta('NoAutenticado'),
        403: respuesta('LeccionNoAccesible'),
        404: respuesta('LeccionNoEncontrada'),
      },
    },
  },
  '/cursos/{id}/progreso': {
    get: {
      tags: ['Aprendizaje'],
      summary: 'Progreso propio en un curso en el que el estudiante está inscrito',
      description:
        'Solo el progreso del usuario del token. Estado de cada lección por `orden` (`completada`, `disponible` o `bloqueada`), `porcentaje` (lecciones completadas / total, entero de 0 a 100) y `completado`. `intentos` y `mejorNota` van en `null` para las lecciones de contenido. No trae el contenido de ninguna lección.',
      security: seguridad,
      parameters: [parametroId('Id del curso')],
      responses: {
        200: { description: 'Progreso en el curso', ...json(ref('ProgresoCurso')) },
        400: respuesta('Validacion'),
        401: respuesta('NoAutenticado'),
        403: respuesta('CursoNoAccesible'),
        404: respuesta('NoEncontrado'),
      },
    },
  },
  '/lecciones/{id}/completar': {
    post: {
      tags: ['Aprendizaje'],
      summary: 'Marca como completada una lección de contenido',
      description:
        'Solo estudiantes inscritos, sobre una lección disponible (si no, 403 `LECCION_BLOQUEADA`). Un cuestionario no se completa acá: se completa aprobándolo (422 `LECCION_NO_ES_CONTENIDO`). El body va vacío o `{}`; cualquier campo responde 400 "Campo no permitido". Es idempotente: repetirlo responde lo mismo y no cambia nada. Si con esta lección quedan todas completadas, `cursoCompletado` es `true`.',
      security: seguridad,
      parameters: [parametroId('Id de la lección')],
      requestBody: {
        required: false,
        ...json({ type: 'object', additionalProperties: false, example: {} }),
      },
      responses: {
        200: { description: 'Lección completada', ...json(ref('LeccionCompletada')) },
        400: respuesta('Validacion'),
        401: respuesta('NoAutenticado'),
        403: respuesta('LeccionNoAccesible'),
        404: respuesta('LeccionNoEncontrada'),
        422: respuesta('LeccionNoEsContenido'),
      },
    },
  },
  '/lecciones/{id}/intentos': {
    post: {
      tags: ['Aprendizaje'],
      summary: 'Rinde un cuestionario: se califica en el servidor',
      description:
        'Solo estudiantes inscritos, sobre un cuestionario disponible (si no, 403 `LECCION_BLOQUEADA`). Se responde cada pregunta de la lección exactamente una vez con el `indice` (desde 0) de la opción elegida; una pregunta de más, de menos o de otra lección responde 400 con `campo: "respuestas"`, y un índice que no es una opción, 400 con `campo: "respuestas.<i>.indice"`. Máximo 3 intentos (el cuarto responde 422 `INTENTOS_AGOTADOS`, aunque las respuestas sean inválidas). La nota es el porcentaje de respuestas correctas, redondeado; `aprobado` mira la mejor nota (`mejorNota ≥ notaMinima`), no solo este intento. Aprobar completa la lección; se puede volver a rendir mientras queden intentos. La respuesta no trae las respuestas correctas. No es idempotente: cada envío es un intento.',
      security: seguridad,
      parameters: [parametroId('Id de la lección (cuestionario)')],
      requestBody: { required: true, ...json(ref('IntentoEntrada')) },
      responses: {
        201: { description: 'Intento calificado', ...json(ref('ResultadoIntento')) },
        400: respuesta('Validacion'),
        401: respuesta('NoAutenticado'),
        403: respuesta('LeccionNoAccesible'),
        404: respuesta('LeccionNoEncontrada'),
        422: respuesta('CuestionarioNoRendible'),
      },
    },
  },
};
