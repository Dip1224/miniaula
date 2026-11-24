const seguridad = [{ bearerAuth: [] }];

const parametroId = (description) => ({
  name: 'id',
  in: 'path',
  required: true,
  description,
  schema: { type: 'integer', minimum: 1, maximum: 2147483647 },
});

const json = (schema, example) => ({ content: { 'application/json': { schema, example } } });

const jsonConEjemplos = (schema, ejemplos) => ({
  content: {
    'application/json': {
      schema,
      examples: Object.fromEntries(
        Object.entries(ejemplos).map(([nombre, value]) => [nombre, { value }]),
      ),
    },
  },
});

// Un curso de dos lecciones: la de contenido completada y el cuestionario con un intento de 50.
// `preguntas` no trae `indiceCorrecto`: la respuesta correcta no sale nunca.
const leccionDeContenido = {
  id: 1,
  cursoId: 3,
  titulo: 'Qué es Node',
  tipo: 'contenido',
  orden: 1,
  contenido: 'Node ejecuta JavaScript fuera del navegador.',
  videoUrl: 'https://miniaula.test/videos/que-es-node',
  completada: true,
};
const leccionDeCuestionario = {
  id: 2,
  cursoId: 3,
  titulo: 'Primer cuestionario',
  tipo: 'cuestionario',
  orden: 2,
  notaMinima: 70,
  preguntas: [
    { id: 1, enunciado: '¿Qué motor de JavaScript usa Node?', opciones: ['V8', 'SpiderMonkey'] },
    {
      id: 2,
      enunciado: '¿Qué comando instala un paquete?',
      opciones: ['npm install', 'npm start'],
    },
  ],
  intentos: 1,
  intentosRestantes: 2,
  mejorNota: 50,
  aprobado: false,
};
const progreso = {
  cursoId: 3,
  titulo: 'Node desde cero',
  estado: 'publicado',
  porcentaje: 50,
  completado: false,
  lecciones: [
    {
      id: 1,
      titulo: 'Qué es Node',
      tipo: 'contenido',
      orden: 1,
      estado: 'completada',
      intentos: null,
      mejorNota: null,
    },
    {
      id: 2,
      titulo: 'Primer cuestionario',
      tipo: 'cuestionario',
      orden: 2,
      estado: 'disponible',
      intentos: 1,
      mejorNota: 50,
    },
  ],
};
const intento = {
  respuestas: [
    { preguntaId: 1, indice: 1 },
    { preguntaId: 2, indice: 0 },
  ],
};
const resultado = {
  nota: 50,
  aprobadoEnEsteIntento: false,
  aprobado: false,
  notaMinima: 70,
  intento: 1,
  intentosRestantes: 2,
  mejorNota: 50,
  cursoCompletado: false,
};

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
          ...jsonConEjemplos(ref('LeccionEstudiante'), {
            contenido: leccionDeContenido,
            cuestionario: leccionDeCuestionario,
          }),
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
        200: { description: 'Progreso en el curso', ...json(ref('ProgresoCurso'), progreso) },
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
        ...json({ type: 'object', additionalProperties: false }, {}),
      },
      responses: {
        200: {
          description: 'Lección completada',
          ...json(ref('LeccionCompletada'), {
            leccionId: 1,
            completada: true,
            porcentaje: 50,
            cursoCompletado: false,
          }),
        },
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
      requestBody: { required: true, ...json(ref('IntentoEntrada'), intento) },
      responses: {
        201: { description: 'Intento calificado', ...json(ref('ResultadoIntento'), resultado) },
        400: respuesta('Validacion'),
        401: respuesta('NoAutenticado'),
        403: respuesta('LeccionNoAccesible'),
        404: respuesta('LeccionNoEncontrada'),
        422: respuesta('CuestionarioNoRendible'),
      },
    },
  },
};
