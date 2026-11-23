const json = (schema, example) => ({ content: { 'application/json': { schema, example } } });

const TOKEN = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOjEsInJvbCI6ImVzdHVkaWFudGUifQ.firma';
const usuario = {
  id: 1,
  nombre: 'Ana Pérez',
  email: 'ana@miniaula.test',
  rol: 'estudiante',
  creadoEn: '2026-11-15T14:00:00.000Z',
};
const sesion = { token: TOKEN, usuario };

const ref = (nombre) => ({ $ref: `#/components/schemas/${nombre}` });

const respuesta = (nombre) => ({ $ref: `#/components/responses/${nombre}` });

export const paths = {
  '/auth/register': {
    post: {
      tags: ['Autenticación'],
      summary: 'Crea una cuenta',
      description: 'El email se guarda en minúsculas. Devuelve la sesión ya iniciada.',
      requestBody: {
        required: true,
        ...json(ref('RegistroEntrada'), {
          nombre: 'Ana Pérez',
          email: 'ana@miniaula.test',
          password: 'una-clave-larga',
          rol: 'estudiante',
        }),
      },
      responses: {
        201: { description: 'Cuenta creada y sesión iniciada', ...json(ref('Sesion'), sesion) },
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
      requestBody: {
        required: true,
        ...json(ref('LoginEntrada'), { email: 'ana@miniaula.test', password: 'una-clave-larga' }),
      },
      responses: {
        200: { description: 'Sesión iniciada', ...json(ref('Sesion'), sesion) },
        400: respuesta('Validacion'),
        401: respuesta('CredencialesInvalidas'),
        429: respuesta('DemasiadosIntentos'),
      },
    },
  },
};
