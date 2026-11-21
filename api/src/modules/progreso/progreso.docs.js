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
};
