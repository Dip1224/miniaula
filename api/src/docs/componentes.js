import { errorLeccionBloqueada, errorNoInscrito } from '../errors/acceso.js';
import { errorSinPermiso } from '../errors/auth.js';
import { errorInscripcionDuplicada, MENSAJE_LECCION_NO_ENCONTRADA } from '../errors/recursos.js';
import {
  errorCuestionarioRendido,
  errorCursoConAvance,
  errorCursoArchivado,
  errorCursoConInscritos,
  errorCursoSinLecciones,
  errorCuestionarioSinPreguntas,
  errorIntentosAgotados,
  errorLeccionNoEsContenido,
  errorLeccionNoEsCuestionario,
  errorLimiteDeLecciones,
  errorTipoNoEditable,
} from '../errors/reglas.js';
import { MAXIMO_OPCIONES } from '../modules/preguntas/preguntas.schemas.js';
import {
  CATEGORIAS,
  ESTADOS_CURSO,
  ESTADOS_PEDIBLES_CURSO,
  MAXIMO_INTENTOS,
  MAXIMO_LECCIONES_POR_CURSO,
  NIVELES,
  TIPOS_LECCION,
} from '../utils/catalogos.js';

const errorPreguntasRendidas = () => errorCuestionarioRendido('no se pueden cambiar sus preguntas');

const error = (code, message, description = message) => ({
  description,
  content: {
    'application/json': {
      schema: { $ref: '#/components/schemas/Error' },
      example: { error: { code, message, details: null } },
    },
  },
});

const ejemplo = (fabrica, description) => {
  const { code, message } = fabrica();
  return error(code, message, description);
};

const variosEjemplos = (description, fabricas) => ({
  description,
  content: {
    'application/json': {
      schema: { $ref: '#/components/schemas/Error' },
      examples: Object.fromEntries(
        fabricas.map((fabrica) => {
          const { code, message } = fabrica();
          return [code, { value: { error: { code, message, details: null } } }];
        }),
      ),
    },
  },
});

// Sin `maxLength`: ese límite cuenta caracteres y la API mide bytes.
const HASTA_72_BYTES = 'Hasta 72 bytes en UTF-8';

const camposCurso = {
  id: { type: 'integer', example: 1 },
  titulo: { type: 'string', minLength: 3, maxLength: 120, example: 'Node desde cero' },
  descripcion: { type: ['string', 'null'], maxLength: 2000, example: 'Un curso corto' },
  categoria: { type: 'string', enum: [...CATEGORIAS] },
  nivel: { type: 'string', enum: [...NIVELES] },
  estado: { type: 'string', enum: [...ESTADOS_CURSO] },
  creadoEn: { type: 'string', format: 'date-time' },
  totalLecciones: { type: 'integer', example: 3 },
  totalInscritos: { type: 'integer', example: 0 },
};

const camposCatalogo = {
  id: camposCurso.id,
  titulo: camposCurso.titulo,
  descripcion: camposCurso.descripcion,
  categoria: camposCurso.categoria,
  nivel: camposCurso.nivel,
  estado: camposCurso.estado,
  creadoEn: camposCurso.creadoEn,
  totalLecciones: camposCurso.totalLecciones,
};

const camposLeccionEstudiante = {
  required: ['id', 'cursoId', 'titulo', 'tipo', 'orden'],
  properties: {
    id: { type: 'integer', example: 1 },
    cursoId: camposCurso.id,
    titulo: { type: 'string', example: 'Qué es Node' },
    orden: { type: 'integer', minimum: 1, example: 1 },
  },
};

const camposIntentos = {
  intentos: {
    type: 'integer',
    minimum: 0,
    maximum: MAXIMO_INTENTOS,
    description: 'Intentos usados',
    example: 0,
  },
  mejorNota: {
    type: ['integer', 'null'],
    minimum: 0,
    maximum: 100,
    description: '`null` sin intentos o en una lección de contenido',
  },
};

const CursoInstructor = {
  type: 'object',
  required: Object.keys(camposCurso),
  properties: camposCurso,
};

export const componentes = {
  securitySchemes: {
    bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
  },
  schemas: {
    Error: {
      type: 'object',
      required: ['error'],
      properties: {
        error: {
          type: 'object',
          required: ['code', 'message', 'details'],
          properties: {
            code: { type: 'string', example: 'NO_ENCONTRADO' },
            message: { type: 'string', example: 'Recurso no encontrado' },
            details: {
              type: ['array', 'null'],
              items: { $ref: '#/components/schemas/DetalleValidacion' },
            },
          },
        },
      },
    },
    DetalleValidacion: {
      type: 'object',
      required: ['campo', 'mensaje'],
      properties: {
        campo: { type: 'string', example: 'email' },
        mensaje: { type: 'string', example: 'Correo electrónico inválido' },
      },
    },
    Usuario: {
      type: 'object',
      required: ['id', 'nombre', 'email', 'rol', 'creadoEn'],
      properties: {
        id: { type: 'integer', example: 1 },
        nombre: { type: 'string', example: 'Ana Pérez' },
        email: { type: 'string', format: 'email', example: 'ana@miniaula.test' },
        rol: { type: 'string', enum: ['estudiante', 'instructor'] },
        creadoEn: { type: 'string', format: 'date-time' },
      },
    },
    Sesion: {
      type: 'object',
      required: ['token', 'usuario'],
      properties: {
        token: { type: 'string', description: 'JWT para la cabecera Authorization: Bearer' },
        usuario: { $ref: '#/components/schemas/Usuario' },
      },
    },
    RegistroEntrada: {
      type: 'object',
      required: ['nombre', 'email', 'password', 'rol'],
      additionalProperties: false,
      properties: {
        nombre: { type: 'string', minLength: 2, maxLength: 80, example: 'Ana Pérez' },
        email: {
          type: 'string',
          format: 'email',
          maxLength: 254,
          example: 'ana@miniaula.test',
          description: 'Se guarda en minúsculas',
        },
        password: { type: 'string', minLength: 8, format: 'password', description: HASTA_72_BYTES },
        rol: { type: 'string', enum: ['estudiante', 'instructor'] },
      },
    },
    LoginEntrada: {
      type: 'object',
      required: ['email', 'password'],
      additionalProperties: false,
      properties: {
        email: { type: 'string', example: 'ana@miniaula.test' },
        password: { type: 'string', format: 'password', description: HASTA_72_BYTES },
      },
    },
    PerfilEntrada: {
      type: 'object',
      required: ['nombre'],
      additionalProperties: false,
      properties: {
        nombre: { type: 'string', minLength: 2, maxLength: 80, example: 'Ana Pérez' },
        passwordActual: {
          type: 'string',
          maxLength: 72,
          format: 'password',
          description: 'Obligatoria si se envía passwordNueva',
        },
        passwordNueva: {
          type: 'string',
          minLength: 8,
          format: 'password',
          description: HASTA_72_BYTES,
        },
      },
      description: 'passwordNueva es opcional; si se envía, requiere passwordActual',
    },
    CursoEntrada: {
      type: 'object',
      required: ['titulo', 'categoria', 'nivel'],
      additionalProperties: false,
      properties: {
        titulo: camposCurso.titulo,
        descripcion: {
          ...camposCurso.descripcion,
          description: 'Vacía o ausente se guarda como null',
        },
        categoria: camposCurso.categoria,
        nivel: camposCurso.nivel,
      },
    },
    EstadoEntrada: {
      type: 'object',
      required: ['estado'],
      additionalProperties: false,
      properties: {
        estado: {
          type: 'string',
          enum: [...ESTADOS_PEDIBLES_CURSO],
          description: 'Nunca se vuelve a borrador',
        },
      },
    },
    CursoCatalogo: {
      type: 'object',
      required: Object.keys(camposCatalogo),
      properties: camposCatalogo,
    },
    CursoDetalle: {
      type: 'object',
      required: [...Object.keys(camposCatalogo), 'lecciones'],
      properties: {
        ...camposCatalogo,
        lecciones: { type: 'array', items: { $ref: '#/components/schemas/LeccionTemario' } },
      },
    },
    Inscripcion: {
      type: 'object',
      required: ['id', 'cursoId', 'fechaInscripcion', 'completado'],
      properties: {
        id: { type: 'integer', example: 1 },
        cursoId: { type: 'integer', example: 1 },
        fechaInscripcion: { type: 'string', format: 'date-time' },
        completado: { type: 'boolean', example: false },
      },
    },
    InscripcionDelEstudiante: {
      type: 'object',
      required: ['id', 'fechaInscripcion', 'completado', 'porcentaje', 'curso'],
      properties: {
        id: { type: 'integer', example: 12 },
        fechaInscripcion: { type: 'string', format: 'date-time' },
        completado: { type: 'boolean', example: false },
        porcentaje: {
          type: 'integer',
          minimum: 0,
          maximum: 100,
          example: 40,
          description: 'Lecciones superadas / total de lecciones del curso',
        },
        curso: {
          type: 'object',
          required: ['id', 'titulo', 'categoria', 'nivel', 'estado', 'totalLecciones'],
          properties: {
            id: camposCurso.id,
            titulo: camposCurso.titulo,
            categoria: camposCurso.categoria,
            nivel: camposCurso.nivel,
            estado: camposCurso.estado,
            totalLecciones: camposCurso.totalLecciones,
          },
        },
      },
    },
    LeccionTemario: {
      type: 'object',
      required: ['id', 'titulo', 'tipo', 'orden'],
      properties: {
        id: { type: 'integer', example: 1 },
        titulo: { type: 'string', example: 'Qué es Node' },
        tipo: { type: 'string', enum: [...TIPOS_LECCION] },
        orden: { type: 'integer', minimum: 1, example: 1 },
      },
    },
    ResumenLeccion: {
      type: 'object',
      description:
        'Una lección y cuántos inscritos están detenidos en ella: empezaron, no terminaron y es su primera lección no superada.',
      required: ['id', 'titulo', 'orden', 'estudiantes'],
      properties: {
        id: { type: 'integer', example: 2 },
        titulo: { type: 'string', example: 'Primer cuestionario' },
        orden: { type: 'integer', minimum: 1, example: 2 },
        estudiantes: { type: 'integer', minimum: 0, example: 2 },
      },
    },
    ResumenCuestionario: {
      type: 'object',
      required: ['id', 'titulo', 'rendidos', 'aprobados', 'notaPromedio'],
      properties: {
        id: { type: 'integer', example: 2 },
        titulo: { type: 'string', example: 'Primer cuestionario' },
        rendidos: {
          type: 'integer',
          minimum: 0,
          description: 'Inscritos con al menos un intento',
          example: 3,
        },
        aprobados: {
          type: 'integer',
          minimum: 0,
          description: 'Inscritos que lo aprobaron',
          example: 2,
        },
        notaPromedio: {
          type: ['integer', 'null'],
          minimum: 0,
          maximum: 100,
          description:
            'Promedio redondeado de la mejor nota de quienes lo rindieron; null si nadie lo rindió',
          example: 60,
        },
      },
    },
    ResumenPanel: {
      type: 'object',
      required: [
        'cursoId',
        'inscritos',
        'completados',
        'progresoPromedio',
        'notaPromedio',
        'sinEmpezar',
        'leccionDondeSeDetienen',
        'cuestionarios',
        'lecciones',
      ],
      properties: {
        cursoId: { type: 'integer', example: 1 },
        inscritos: { type: 'integer', minimum: 0, example: 6 },
        completados: {
          type: 'integer',
          minimum: 0,
          description: 'Inscritos con todas las lecciones superadas',
          example: 1,
        },
        progresoPromedio: {
          type: ['integer', 'null'],
          minimum: 0,
          maximum: 100,
          description: 'Promedio redondeado del % de avance de cada inscrito; null sin inscritos',
          example: 38,
        },
        notaPromedio: {
          type: ['integer', 'null'],
          minimum: 0,
          maximum: 100,
          description:
            'Promedio redondeado de la mejor nota de cada cuestionario rendido (al menos un intento); null si nadie rindió',
          example: 68,
        },
        sinEmpezar: {
          type: 'integer',
          minimum: 0,
          description: 'Inscritos sin ningún progreso',
          example: 2,
        },
        leccionDondeSeDetienen: {
          oneOf: [{ $ref: '#/components/schemas/ResumenLeccion' }, { type: 'null' }],
          description:
            'La lección de `lecciones` con más estudiantes; en empate, la de menor orden; null si todas tienen 0',
        },
        cuestionarios: {
          type: 'array',
          description: 'Todos los cuestionarios del curso por orden',
          items: { $ref: '#/components/schemas/ResumenCuestionario' },
        },
        lecciones: {
          type: 'array',
          description: 'Todas las lecciones del curso por orden, también las que tienen 0',
          items: { $ref: '#/components/schemas/ResumenLeccion' },
        },
      },
    },
    CursoInstructor,
    CursoInstructorDetalle: {
      type: 'object',
      required: [...CursoInstructor.required, 'lecciones'],
      properties: {
        ...camposCurso,
        lecciones: { type: 'array', items: { $ref: '#/components/schemas/LeccionInstructor' } },
      },
    },
    LeccionInstructor: {
      type: 'object',
      required: [
        'id',
        'titulo',
        'tipo',
        'orden',
        'contenido',
        'videoUrl',
        'notaMinima',
        'totalPreguntas',
        'rendida',
      ],
      properties: {
        id: { type: 'integer', example: 1 },
        titulo: { type: 'string', example: 'Qué es Node' },
        tipo: { type: 'string', enum: [...TIPOS_LECCION] },
        orden: { type: 'integer', minimum: 1, example: 1 },
        contenido: { type: ['string', 'null'] },
        videoUrl: { type: ['string', 'null'], format: 'uri' },
        notaMinima: { type: ['integer', 'null'], minimum: 0, maximum: 100 },
        totalPreguntas: { type: 'integer', example: 0 },
        rendida: {
          type: 'boolean',
          description: 'Algún estudiante ya rindió este cuestionario',
        },
      },
    },
    LeccionInstructorDetalle: {
      allOf: [
        { $ref: '#/components/schemas/LeccionInstructor' },
        {
          type: 'object',
          required: ['preguntas'],
          properties: {
            preguntas: { type: 'array', items: { $ref: '#/components/schemas/Pregunta' } },
          },
        },
      ],
    },
    Pregunta: {
      type: 'object',
      required: ['id', 'enunciado', 'opciones'],
      properties: {
        id: { type: 'integer', example: 1 },
        enunciado: { type: 'string', example: '¿Cuánto es 1 + 1?' },
        opciones: { type: 'array', items: { type: 'string' }, example: ['1', '2', '3'] },
      },
    },
    PreguntaEntrada: {
      type: 'object',
      required: ['enunciado', 'opciones', 'indiceCorrecto'],
      additionalProperties: false,
      properties: {
        enunciado: { type: 'string', minLength: 1, maxLength: 500, example: '¿Cuánto es 1 + 1?' },
        opciones: {
          type: 'array',
          minItems: 2,
          maxItems: MAXIMO_OPCIONES,
          items: { type: 'string', minLength: 1, maxLength: 200 },
          example: ['1', '2', '3'],
        },
        indiceCorrecto: {
          type: 'integer',
          minimum: 0,
          description: 'Posición (desde 0) de la opción correcta; tiene que existir en `opciones`',
          example: 1,
        },
      },
    },
    LeccionContenidoEntrada: {
      type: 'object',
      required: ['tipo', 'titulo', 'contenido'],
      additionalProperties: false,
      properties: {
        tipo: { type: 'string', const: 'contenido' },
        titulo: { type: 'string', minLength: 3, maxLength: 120, example: 'Qué es Node' },
        contenido: { type: 'string', minLength: 1, maxLength: 20000 },
        videoUrl: {
          anyOf: [
            {
              type: 'string',
              format: 'uri',
              pattern: '^[hH][tT][tT][pP][sS]?://',
              maxLength: 2048,
            },
            { type: 'string', const: '' },
            { type: 'null' },
          ],
          description: 'http o https; vacía o ausente se guarda como null',
        },
      },
    },
    LeccionCuestionarioEntrada: {
      type: 'object',
      required: ['tipo', 'titulo', 'notaMinima'],
      additionalProperties: false,
      properties: {
        tipo: { type: 'string', const: 'cuestionario' },
        titulo: { type: 'string', minLength: 3, maxLength: 120, example: 'Repaso' },
        notaMinima: { type: 'integer', minimum: 0, maximum: 100, example: 70 },
      },
    },
    LeccionEntrada: {
      description: 'Los campos dependen de `tipo`. El `orden` lo pone el servidor.',
      oneOf: [
        { $ref: '#/components/schemas/LeccionContenidoEntrada' },
        { $ref: '#/components/schemas/LeccionCuestionarioEntrada' },
      ],
      discriminator: {
        propertyName: 'tipo',
        mapping: {
          contenido: '#/components/schemas/LeccionContenidoEntrada',
          cuestionario: '#/components/schemas/LeccionCuestionarioEntrada',
        },
      },
    },
    OrdenEntrada: {
      type: 'object',
      required: ['orden'],
      additionalProperties: false,
      properties: {
        orden: {
          type: 'array',
          minItems: 1,
          maxItems: MAXIMO_LECCIONES_POR_CURSO,
          uniqueItems: true,
          items: { type: 'integer', minimum: 1, maximum: 2147483647 },
          description:
            'Los ids de **todas** las lecciones del curso, cada uno una vez, en el orden nuevo',
          example: [3, 1, 2],
        },
      },
    },
    LeccionEstudiante: {
      oneOf: [
        { $ref: '#/components/schemas/LeccionEstudianteContenido' },
        { $ref: '#/components/schemas/LeccionEstudianteCuestionario' },
      ],
      discriminator: {
        propertyName: 'tipo',
        mapping: {
          contenido: '#/components/schemas/LeccionEstudianteContenido',
          cuestionario: '#/components/schemas/LeccionEstudianteCuestionario',
        },
      },
    },
    LeccionEstudianteContenido: {
      type: 'object',
      required: [...camposLeccionEstudiante.required, 'contenido', 'videoUrl', 'completada'],
      properties: {
        ...camposLeccionEstudiante.properties,
        tipo: { type: 'string', const: 'contenido' },
        contenido: { type: 'string', example: 'Node ejecuta JavaScript fuera del navegador' },
        videoUrl: { type: ['string', 'null'], format: 'uri' },
        completada: { type: 'boolean', example: false },
      },
    },
    LeccionEstudianteCuestionario: {
      type: 'object',
      required: [
        ...camposLeccionEstudiante.required,
        'notaMinima',
        'preguntas',
        'intentos',
        'intentosRestantes',
        'mejorNota',
        'aprobado',
      ],
      properties: {
        ...camposLeccionEstudiante.properties,
        tipo: { type: 'string', const: 'cuestionario' },
        notaMinima: { type: 'integer', minimum: 0, maximum: 100, example: 60 },
        preguntas: {
          type: 'array',
          description: 'Por `id` ascendente; nunca la respuesta correcta',
          items: { $ref: '#/components/schemas/Pregunta' },
        },
        ...camposIntentos,
        intentosRestantes: {
          type: 'integer',
          minimum: 0,
          maximum: MAXIMO_INTENTOS,
          example: MAXIMO_INTENTOS,
        },
        aprobado: { type: 'boolean', description: '`mejorNota` ≥ `notaMinima`', example: false },
      },
    },
    LeccionCompletada: {
      type: 'object',
      required: ['leccionId', 'completada', 'porcentaje', 'cursoCompletado'],
      properties: {
        leccionId: { type: 'integer', example: 1 },
        completada: { type: 'boolean', const: true },
        porcentaje: { type: 'integer', minimum: 0, maximum: 100, example: 40 },
        cursoCompletado: { type: 'boolean', example: false },
      },
    },
    IntentoEntrada: {
      type: 'object',
      required: ['respuestas'],
      additionalProperties: false,
      properties: {
        respuestas: {
          type: 'array',
          description: 'Una por cada pregunta de la lección, sin repetir `preguntaId`',
          items: {
            type: 'object',
            required: ['preguntaId', 'indice'],
            additionalProperties: false,
            properties: {
              preguntaId: { type: 'integer', minimum: 1, example: 1 },
              indice: {
                type: 'integer',
                minimum: 0,
                description: 'Posición (desde 0) de la opción elegida',
                example: 1,
              },
            },
          },
        },
      },
    },
    ResultadoIntento: {
      type: 'object',
      required: [
        'nota',
        'aprobadoEnEsteIntento',
        'aprobado',
        'notaMinima',
        'intento',
        'intentosRestantes',
        'mejorNota',
        'cursoCompletado',
      ],
      properties: {
        nota: { type: 'integer', minimum: 0, maximum: 100, example: 67 },
        aprobadoEnEsteIntento: { type: 'boolean', description: '`nota` ≥ `notaMinima`' },
        aprobado: { type: 'boolean', description: '`mejorNota` ≥ `notaMinima`' },
        notaMinima: { type: 'integer', minimum: 0, maximum: 100, example: 60 },
        intento: {
          type: 'integer',
          minimum: 1,
          maximum: MAXIMO_INTENTOS,
          description: 'Número de este intento',
          example: 1,
        },
        intentosRestantes: { type: 'integer', minimum: 0, maximum: MAXIMO_INTENTOS, example: 2 },
        mejorNota: { type: 'integer', minimum: 0, maximum: 100, example: 67 },
        cursoCompletado: { type: 'boolean', example: false },
      },
    },
    ProgresoCurso: {
      type: 'object',
      required: ['cursoId', 'titulo', 'estado', 'porcentaje', 'completado', 'lecciones'],
      properties: {
        cursoId: camposCurso.id,
        titulo: camposCurso.titulo,
        estado: camposCurso.estado,
        porcentaje: { type: 'integer', minimum: 0, maximum: 100, example: 40 },
        completado: { type: 'boolean', example: false },
        lecciones: {
          type: 'array',
          items: {
            type: 'object',
            required: ['id', 'titulo', 'tipo', 'orden', 'estado', 'intentos', 'mejorNota'],
            properties: {
              id: { type: 'integer', example: 1 },
              titulo: { type: 'string', example: 'Qué es Node' },
              tipo: { type: 'string', enum: [...TIPOS_LECCION] },
              orden: { type: 'integer', minimum: 1, example: 1 },
              estado: { type: 'string', enum: ['completada', 'disponible', 'bloqueada'] },
              intentos: {
                ...camposIntentos.intentos,
                type: ['integer', 'null'],
                description: 'Intentos usados; `null` en una lección de contenido',
              },
              mejorNota: camposIntentos.mejorNota,
            },
          },
        },
      },
    },
    MetaPaginacion: {
      type: 'object',
      required: ['page', 'limit', 'total', 'totalPages'],
      properties: {
        page: { type: 'integer', example: 1 },
        limit: { type: 'integer', example: 10 },
        total: { type: 'integer', example: 23 },
        totalPages: { type: 'integer', example: 3 },
      },
    },
  },
  responses: {
    Validacion: {
      description: 'Datos inválidos',
      content: {
        'application/json': {
          schema: { $ref: '#/components/schemas/Error' },
          example: {
            error: {
              code: 'VALIDACION',
              message: 'Datos inválidos',
              details: [{ campo: 'email', mensaje: 'Correo electrónico inválido' }],
            },
          },
        },
      },
    },
    NoAutenticado: error('NO_AUTENTICADO', 'Se requiere iniciar sesión'),
    SinPermiso: error('SIN_PERMISO', 'No tienes permiso para esta acción'),
    CredencialesInvalidas: error('CREDENCIALES_INVALIDAS', 'Email o contraseña incorrectos'),
    PasswordActualIncorrecta: error(
      'PASSWORD_ACTUAL_INCORRECTA',
      'La contraseña actual no es correcta',
    ),
    EmailDuplicado: error('EMAIL_DUPLICADO', 'Ya existe una cuenta con ese email'),
    DemasiadosIntentos: error(
      'DEMASIADOS_INTENTOS',
      'Demasiados intentos fallidos; espera unos minutos',
    ),
    NoEncontrado: error(
      'NO_ENCONTRADO',
      'Curso no encontrado',
      'El recurso no existe; `message` dice cuál',
    ),
    ReglaDeNegocio: ejemplo(
      errorCursoSinLecciones,
      'Regla de negocio incumplida: `code` dice cuál',
    ),
    CursoConInscritos: ejemplo(
      errorCursoConInscritos,
      'El curso tiene estudiantes inscritos: se puede archivar, no borrar',
    ),
    InscripcionDuplicada: ejemplo(
      errorInscripcionDuplicada,
      'El estudiante ya está inscrito en el curso',
    ),
    CursoArchivado: ejemplo(
      errorCursoArchivado,
      'El curso está archivado: no admite inscripciones nuevas',
    ),
    LeccionNoEncontrada: error('NO_ENCONTRADO', MENSAJE_LECCION_NO_ENCONTRADA),
    LimiteDeLecciones: ejemplo(errorLimiteDeLecciones, 'El curso ya tiene 100 lecciones'),
    LeccionNoEditable: variosEjemplos(
      'Se pidió cambiar el tipo, o la nota mínima de un cuestionario ya rendido',
      [errorTipoNoEditable, errorCuestionarioRendido],
    ),
    LeccionesNoReordenables: ejemplo(
      errorCursoConAvance,
      'El curso tiene estudiantes inscritos: sus lecciones no se reordenan',
    ),
    PreguntaNoEncontrada: error('NO_ENCONTRADO', 'Pregunta no encontrada'),
    PreguntaNoCreable: variosEjemplos('La lección no es un cuestionario, o ya fue rendido', [
      errorLeccionNoEsCuestionario,
      errorPreguntasRendidas,
    ]),
    PreguntaNoEditable: ejemplo(errorPreguntasRendidas, 'El cuestionario ya fue rendido'),
    PreguntaNoBorrable: variosEjemplos(
      'El cuestionario ya fue rendido, o es la última pregunta de un curso publicado o archivado',
      [errorPreguntasRendidas, () => errorCuestionarioSinPreguntas('Repaso final')],
    ),
    LeccionNoBorrable: variosEjemplos(
      'El curso tiene inscritos, o es la única lección de un curso publicado o archivado',
      [errorCursoConAvance, errorCursoSinLecciones],
    ),
    LeccionNoAccesible: variosEjemplos(
      'No es estudiante, no está inscrito en el curso, o la lección anterior no está completada',
      [errorSinPermiso, errorNoInscrito, () => errorLeccionBloqueada('Qué es Node')],
    ),
    LeccionNoEsContenido: ejemplo(
      errorLeccionNoEsContenido,
      'La lección es un cuestionario: se completa aprobándolo',
    ),
    CuestionarioNoRendible: variosEjemplos(
      'La lección no es un cuestionario, no tiene preguntas o ya no quedan intentos',
      [
        errorLeccionNoEsCuestionario,
        () => errorCuestionarioSinPreguntas('Repaso'),
        errorIntentosAgotados,
      ],
    ),
    CursoNoAccesible: variosEjemplos('No es estudiante, o no está inscrito en el curso', [
      errorSinPermiso,
      errorNoInscrito,
    ]),
  },
};
