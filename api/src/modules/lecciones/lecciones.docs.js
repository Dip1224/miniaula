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

const contenido = {
  id: 1,
  titulo: 'Qué es Node',
  tipo: 'contenido',
  orden: 1,
  contenido: 'Node ejecuta JavaScript fuera del navegador.',
  videoUrl: 'https://miniaula.test/videos/que-es-node',
  notaMinima: null,
  totalPreguntas: 0,
  rendida: false,
};
const cuestionario = {
  id: 2,
  titulo: 'Primer cuestionario',
  tipo: 'cuestionario',
  orden: 2,
  contenido: null,
  videoUrl: null,
  notaMinima: 70,
  totalPreguntas: 2,
  rendida: false,
};
const preguntas = [
  { id: 1, enunciado: '¿Qué motor de JavaScript usa Node?', opciones: ['V8', 'SpiderMonkey'] },
  { id: 2, enunciado: '¿Qué comando instala un paquete?', opciones: ['npm install', 'npm start'] },
];
const entradaContenido = {
  tipo: 'contenido',
  titulo: 'Instalar Node',
  contenido: 'Descarga el instalador desde nodejs.org.',
  videoUrl: 'https://miniaula.test/videos/instalar-node',
};
const entradaCuestionario = {
  tipo: 'cuestionario',
  titulo: 'Segundo cuestionario',
  notaMinima: 70,
};
const nueva = {
  ...contenido,
  id: 3,
  titulo: entradaContenido.titulo,
  orden: 3,
  contenido: entradaContenido.contenido,
  videoUrl: entradaContenido.videoUrl,
};
const editada = {
  entrada: { ...entradaContenido, titulo: 'Qué es Node.js' },
  respuesta: { ...contenido, titulo: 'Qué es Node.js' },
};

const ref = (nombre) => ({ $ref: `#/components/schemas/${nombre}` });

const respuesta = (nombre) => ({ $ref: `#/components/responses/${nombre}` });

const errores = {
  400: respuesta('Validacion'),
  401: respuesta('NoAutenticado'),
  403: respuesta('SinPermiso'),
};

const deLeccion = { ...errores, 404: respuesta('LeccionNoEncontrada') };

export const paths = {
  '/instructor/lecciones/{id}': {
    get: {
      tags: ['Lecciones del instructor'],
      summary: 'Lee una lección propia con sus preguntas',
      description:
        'Para el editor del dueño. `preguntas` trae `id`, `enunciado` y `opciones`; nunca la respuesta correcta. Una lección de contenido devuelve `preguntas: []`.',
      security: seguridad,
      parameters: [parametroId('Id de la lección')],
      responses: {
        200: {
          description: 'Lección con sus preguntas',
          ...json(ref('LeccionInstructorDetalle'), { ...cuestionario, preguntas }),
        },
        ...deLeccion,
      },
    },
  },
  '/cursos/{id}/lecciones': {
    post: {
      tags: ['Lecciones del instructor'],
      summary: 'Agrega una lección al final de un curso propio',
      description:
        'El servidor pone el `orden` (la última + 1). Un curso tiene como máximo 100 lecciones (`LIMITE_DE_LECCIONES`). Si el curso tiene inscritos que lo habían terminado, vuelven a quedar en curso.',
      security: seguridad,
      parameters: [parametroId('Id del curso')],
      requestBody: {
        required: true,
        ...jsonConEjemplos(ref('LeccionEntrada'), {
          contenido: entradaContenido,
          cuestionario: entradaCuestionario,
        }),
      },
      responses: {
        201: { description: 'Lección creada', ...json(ref('LeccionInstructor'), nueva) },
        ...errores,
        404: respuesta('NoEncontrado'),
        422: respuesta('LimiteDeLecciones'),
      },
    },
  },
  '/cursos/{id}/lecciones/orden': {
    patch: {
      tags: ['Lecciones del instructor'],
      summary: 'Reordena las lecciones de un curso propio',
      description:
        'Recibe los ids de todas las lecciones del curso en el orden nuevo; quedan numeradas 1..n. Si la lista no es exactamente el conjunto de lecciones del curso (falta una, sobra una o es de otro curso) responde 400 con `campo: "orden"` y no cambia nada. Con estudiantes inscritos responde `CURSO_CON_AVANCE`. Repetir el mismo orden no cambia nada.',
      security: seguridad,
      parameters: [parametroId('Id del curso')],
      requestBody: { required: true, ...json(ref('OrdenEntrada'), { orden: [3, 1, 2] }) },
      responses: {
        200: {
          description: 'Lecciones en el orden nuevo',
          ...json(
            {
              type: 'object',
              required: ['lecciones'],
              properties: { lecciones: { type: 'array', items: ref('LeccionInstructor') } },
            },
            {
              lecciones: [
                { ...nueva, orden: 1 },
                { ...contenido, orden: 2 },
                { ...cuestionario, orden: 3 },
              ],
            },
          ),
        },
        ...errores,
        404: respuesta('NoEncontrado'),
        422: respuesta('LeccionesNoReordenables'),
      },
    },
  },
  '/lecciones/{id}': {
    put: {
      tags: ['Lecciones del instructor'],
      summary: 'Edita una lección propia',
      description:
        'Reemplaza sus campos. El tipo no se cambia (`TIPO_NO_EDITABLE`). La nota mínima de un cuestionario ya rendido no se cambia (`CURSO_CON_AVANCE`); el título sí.',
      security: seguridad,
      parameters: [parametroId('Id de la lección')],
      requestBody: { required: true, ...json(ref('LeccionEntrada'), editada.entrada) },
      responses: {
        200: {
          description: 'Lección editada',
          ...json(ref('LeccionInstructor'), editada.respuesta),
        },
        ...deLeccion,
        422: respuesta('LeccionNoEditable'),
      },
    },
    delete: {
      tags: ['Lecciones del instructor'],
      summary: 'Borra una lección propia',
      description:
        'Las siguientes bajan un lugar. Con estudiantes inscritos responde `CURSO_CON_AVANCE`; la única lección de un curso publicado o archivado responde `CURSO_SIN_LECCIONES`.',
      security: seguridad,
      parameters: [parametroId('Id de la lección')],
      responses: {
        204: { description: 'Lección borrada' },
        ...deLeccion,
        422: respuesta('LeccionNoBorrable'),
      },
    },
  },
};
