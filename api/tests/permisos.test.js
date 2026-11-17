import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { crearAppConBase } from './app-de-prueba.js';
import { crearCurso, crearLeccion, crearPregunta } from './ayudantes/cursos.js';
import { cabeceraDe, crearUsuario } from './ayudantes/sesion.js';

const { app, config, modelos, cerrar } = crearAppConBase();

afterAll(async () => {
  await cerrar();
});

const cuerpoInvalido = {};

const DE_LECCION = { recurso: 'leccion', noEncontrado: 'Lección no encontrada' };

const DE_PREGUNTA = { recurso: 'pregunta', noEncontrado: 'Pregunta no encontrada' };

const ENDPOINTS = [
  { metodo: 'post', ruta: () => '/api/cursos', body: cuerpoInvalido },
  { metodo: 'put', ruta: (id) => `/api/cursos/${id}`, body: cuerpoInvalido, conId: true },
  { metodo: 'get', ruta: () => '/api/instructor/cursos' },
  { metodo: 'get', ruta: (id) => `/api/instructor/cursos/${id}`, conId: true },
  {
    metodo: 'patch',
    ruta: (id) => `/api/cursos/${id}/estado`,
    body: cuerpoInvalido,
    conId: true,
  },
  { metodo: 'delete', ruta: (id) => `/api/cursos/${id}`, conId: true },
  {
    metodo: 'post',
    ruta: (id) => `/api/cursos/${id}/lecciones`,
    body: cuerpoInvalido,
    conId: true,
  },
  {
    metodo: 'put',
    ruta: (id) => `/api/lecciones/${id}`,
    body: cuerpoInvalido,
    conId: true,
    ...DE_LECCION,
  },
  { metodo: 'delete', ruta: (id) => `/api/lecciones/${id}`, conId: true, ...DE_LECCION },
  {
    metodo: 'patch',
    ruta: (id) => `/api/cursos/${id}/lecciones/orden`,
    body: cuerpoInvalido,
    conId: true,
  },
  { metodo: 'get', ruta: (id) => `/api/instructor/lecciones/${id}`, conId: true, ...DE_LECCION },
  {
    metodo: 'post',
    ruta: (id) => `/api/lecciones/${id}/preguntas`,
    body: cuerpoInvalido,
    conId: true,
    ...DE_LECCION,
  },
  {
    metodo: 'put',
    ruta: (id) => `/api/preguntas/${id}`,
    body: cuerpoInvalido,
    conId: true,
    ...DE_PREGUNTA,
  },
  { metodo: 'delete', ruta: (id) => `/api/preguntas/${id}`, conId: true, ...DE_PREGUNTA },
];

const nombre = ({ metodo, ruta }) => `${metodo.toUpperCase()} ${ruta(':id')}`;

function pedir({ metodo, ruta, body }, id, cabecera = {}) {
  const peticion = request(app)[metodo](ruta(id)).set(cabecera);
  return body ? peticion.send(body) : peticion;
}

async function escenario() {
  const duenio = await crearUsuario(modelos, { rol: 'instructor' });
  const ajeno = await crearUsuario(modelos, { rol: 'instructor' });
  const estudiante = await crearUsuario(modelos);
  const curso = await crearCurso(modelos, duenio);
  const leccion = await crearLeccion(modelos, curso);
  const cuestionario = await crearLeccion(modelos, curso, { orden: 2, tipo: 'cuestionario' });
  const pregunta = await crearPregunta(modelos, cuestionario);
  return { duenio, ajeno, estudiante, curso, leccion, pregunta };
}

const idDe = ({ recurso = 'curso' }, escenarioCreado) => escenarioCreado[recurso].id;

describe.each(ENDPOINTS.map((endpoint) => [nombre(endpoint), endpoint]))('%s', (_n, endpoint) => {
  const conId = endpoint.conId ? it : () => {};
  const aunque = endpoint.body ? ', aunque el body sea inválido' : '';

  it(`sin token responde 401${aunque}`, async () => {
    const creado = await escenario();

    const respuesta = await pedir(endpoint, idDe(endpoint, creado));

    expect(respuesta.status).toBe(401);
  });

  it(`un estudiante recibe 403${aunque}`, async () => {
    const creado = await escenario();

    const respuesta = await pedir(
      endpoint,
      idDe(endpoint, creado),
      cabeceraDe(creado.estudiante, config),
    );

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.error.code).toBe('SIN_PERMISO');
  });

  conId(`un instructor ajeno recibe 403${aunque}`, async () => {
    const creado = await escenario();

    const respuesta = await pedir(
      endpoint,
      idDe(endpoint, creado),
      cabeceraDe(creado.ajeno, config),
    );

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.error.code).toBe('SIN_PERMISO');
  });

  conId(`un id inexistente responde 404${aunque}`, async () => {
    const { duenio } = await escenario();

    const respuesta = await pedir(endpoint, 999999, cabeceraDe(duenio, config));

    expect(respuesta.status).toBe(404);
    expect(respuesta.body.error).toMatchObject({
      code: 'NO_ENCONTRADO',
      message: endpoint.noEncontrado ?? 'Curso no encontrado',
    });
  });

  conId('un id "abc" responde 400 antes de mirar el dueño o el body', async () => {
    const { ajeno } = await escenario();

    const respuesta = await pedir(endpoint, 'abc', cabeceraDe(ajeno, config));

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.details).toEqual([{ campo: 'id', mensaje: expect.any(String) }]);
  });
});

describe('rutas de otros módulos', () => {
  it.each([
    ['/api/cursos', 200],
    ['/api/cursos/1', 404],
    ['/api/lecciones/1', 404],
  ])(
    'GET %s sin token no pasa por la autenticación de los cursos del instructor',
    async (ruta, estado) => {
      const respuesta = await request(app).get(ruta);

      expect(respuesta.status).not.toBe(401);
      expect(respuesta.status).toBe(estado);
    },
  );
});
