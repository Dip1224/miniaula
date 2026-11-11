const error = (code, message) => ({
  description: message,
  content: {
    'application/json': {
      schema: { $ref: '#/components/schemas/Error' },
      example: { error: { code, message, details: null } },
    },
  },
});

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
  },
};
