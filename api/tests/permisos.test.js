import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { crearAppConBase } from './app-de-prueba.js';
import { crearCurso } from './ayudantes/cursos.js';
import { cabeceraDe, crearUsuario } from './ayudantes/sesion.js';

const { app, config, modelos, cerrar } = crearAppConBase();

afterAll(async () => {
  await cerrar();
});

const cursoValido = {
  titulo: 'Node desde cero',
  categoria: 'programacion',
  nivel: 'basico',
};

const ENDPOINTS = [
  { metodo: 'post', ruta: () => '/api/cursos', body: cursoValido },
  { metodo: 'put', ruta: (id) => `/api/cursos/${id}`, body: cursoValido, conId: true },
  { metodo: 'get', ruta: () => '/api/instructor/cursos' },
  { metodo: 'get', ruta: (id) => `/api/instructor/cursos/${id}`, conId: true },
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
  it('sin token responde 401', async () => {
    const { curso } = await escenario();

    const respuesta = await pedir(endpoint, curso.id);

    expect(respuesta.status).toBe(401);
  });

  it('un estudiante recibe 403', async () => {
    const { curso, estudiante } = await escenario();

    const respuesta = await pedir(endpoint, curso.id, cabeceraDe(estudiante, config));

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.error.code).toBe('SIN_PERMISO');
  });

  it.runIf(endpoint.conId)('un instructor ajeno recibe 403', async () => {
    const { curso, ajeno } = await escenario();

    const respuesta = await pedir(endpoint, curso.id, cabeceraDe(ajeno, config));

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.error.code).toBe('SIN_PERMISO');
  });

  it.runIf(endpoint.conId)('un id inexistente responde 404', async () => {
    const { duenio } = await escenario();

    const respuesta = await pedir(endpoint, 999999, cabeceraDe(duenio, config));

    expect(respuesta.status).toBe(404);
    expect(respuesta.body.error).toMatchObject({
      code: 'NO_ENCONTRADO',
      message: 'Curso no encontrado',
    });
  });

  it.runIf(endpoint.conId)('un id "abc" responde 400', async () => {
    const { duenio } = await escenario();

    const respuesta = await pedir(endpoint, 'abc', cabeceraDe(duenio, config));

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
