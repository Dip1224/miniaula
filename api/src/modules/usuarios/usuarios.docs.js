const json = (schema, example) => ({ content: { 'application/json': { schema, example } } });

const usuario = {
  id: 1,
  nombre: 'Ana Pérez',
  email: 'ana@miniaula.test',
  rol: 'estudiante',
  creadoEn: '2026-11-15T14:00:00.000Z',
};

const ref = (nombre) => ({ $ref: `#/components/schemas/${nombre}` });

const respuesta = (nombre) => ({ $ref: `#/components/responses/${nombre}` });

export const paths = {
  '/users/me': {
    get: {
      tags: ['Perfil'],
      summary: 'Obtiene el perfil propio',
      security: [{ bearerAuth: [] }],
      responses: {
        200: { description: 'Perfil del usuario autenticado', ...json(ref('Usuario'), usuario) },
        401: respuesta('NoAutenticado'),
      },
    },
    put: {
      tags: ['Perfil'],
      summary: 'Edita el nombre y/o la contraseña propios',
      description:
        'El email y el rol no se editan. Para cambiar la contraseña hay que enviar también la actual.',
      security: [{ bearerAuth: [] }],
      requestBody: {
        required: true,
        ...json(ref('PerfilEntrada'), {
          nombre: 'Ana María Pérez',
          passwordActual: 'una-clave-larga',
          passwordNueva: 'otra-clave-larga',
        }),
      },
      responses: {
        200: {
          description: 'Perfil actualizado',
          ...json(ref('Usuario'), { ...usuario, nombre: 'Ana María Pérez' }),
        },
        400: respuesta('Validacion'),
        401: respuesta('NoAutenticado'),
        422: respuesta('PasswordActualIncorrecta'),
      },
    },
  },
};
