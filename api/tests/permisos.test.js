import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { crearAppConBase } from './app-de-prueba.js';
import { crearCurso } from './ayudantes/cursos.js';
import { cabeceraDe, crearUsuario } from './ayudantes/sesion.js';

const { app, config, modelos, cerrar } = crearAppConBase();

afterAll(async () => {
  await cerrar();
});

const cuerpoInvalido = {};

const ENDPOINTS = [
  { metodo: 'post', ruta: () => '/api/cursos', body: cuerpoInvalido },
  { metodo: 'put', ruta: (id) => `/api/cursos/${id}`, body: cuerpoInvalido, conId: true },
  { metodo: 'get', ruta: () => '/api/instructor/cursos' },
  { metodo: 'get', ruta: (id) => `/api/instructor/cursos/${id}`, conId: true },
  {
    metodo: 'patch',
    ruta: (id) => `/api/cursos/${id}/estado`,
    body: { estado: 'publicado' },
    conId: true,
  },
  { metodo: 'delete', ruta: (id) => `/api/cursos/${id}`, conId: true },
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
  return { duenio, ajeno, estudiante, curso };
}

describe.each(ENDPOINTS.map((endpoint) => [nombre(endpoint), endpoint]))('%s', (_n, endpoint) => {
  const conId = endpoint.conId ? it : () => {};
  const aunque = endpoint.body ? ', aunque el body sea inválido' : '';

  it(`sin token responde 401${aunque}`, async () => {
    const { curso } = await escenario();

    const respuesta = await pedir(endpoint, curso.id);

    expect(respuesta.status).toBe(401);
  });

  it(`un estudiante recibe 403${aunque}`, async () => {
    const { curso, estudiante } = await escenario();

    const respuesta = await pedir(endpoint, curso.id, cabeceraDe(estudiante, config));

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.error.code).toBe('SIN_PERMISO');
  });

  conId(`un instructor ajeno recibe 403${aunque}`, async () => {
    const { curso, ajeno } = await escenario();

    const respuesta = await pedir(endpoint, curso.id, cabeceraDe(ajeno, config));

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.error.code).toBe('SIN_PERMISO');
  });

  conId(`un id inexistente responde 404${aunque}`, async () => {
    const { duenio } = await escenario();

    const respuesta = await pedir(endpoint, 999999, cabeceraDe(duenio, config));

    expect(respuesta.status).toBe(404);
    expect(respuesta.body.error).toMatchObject({
      code: 'NO_ENCONTRADO',
      message: 'Curso no encontrado',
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
  it.each(['/api/cursos', '/api/cursos/1', '/api/lecciones/1'])(
    'GET %s sin token no pasa por la autenticación de los cursos del instructor',
    async (ruta) => {
      const respuesta = await request(app).get(ruta);

      expect(respuesta.status).not.toBe(401);
      expect(respuesta.status).toBe(404);
    },
  );
});
