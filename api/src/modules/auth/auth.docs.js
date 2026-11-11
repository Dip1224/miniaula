const json = (schema) => ({ content: { 'application/json': { schema } } });

const ref = (nombre) => ({ $ref: `#/components/schemas/${nombre}` });

const respuesta = (nombre) => ({ $ref: `#/components/responses/${nombre}` });

export const paths = {
  '/auth/register': {
    post: {
      tags: ['Autenticación'],
      summary: 'Crea una cuenta',
      description:
        'El email se guarda en minúsculas. No inicia sesión: después hay que llamar a `/auth/login`.',
      requestBody: { required: true, ...json(ref('RegistroEntrada')) },
      responses: {
        201: { description: 'Cuenta creada', ...json(ref('Usuario')) },
        400: respuesta('Validacion'),
        409: respuesta('EmailDuplicado'),
      },
    },
  },
  '/auth/login': {
    post: {
      tags: ['Autenticación'],
      summary: 'Inicia sesión',
      description:
        'Devuelve un JWT con `sub` y `rol`. Tras 10 intentos fallidos desde una misma IP en 15 minutos responde 429.',
      requestBody: { required: true, ...json(ref('LoginEntrada')) },
      responses: {
        200: { description: 'Sesión iniciada', ...json(ref('Sesion')) },
        400: respuesta('Validacion'),
        401: respuesta('CredencialesInvalidas'),
        429: respuesta('DemasiadosIntentos'),
      },
    },
  },
};
