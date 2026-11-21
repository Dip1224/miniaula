import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { crearAppConBase } from './app-de-prueba.js';
import { crearCurso, crearLeccion, inscribir } from './ayudantes/cursos.js';
import { cabeceraDe, crearUsuario } from './ayudantes/sesion.js';

// Endpoints del estudiante inscrito. Los que tienen body lo mandan con forma inválida: el 401, el 403, el 400 del id,
// el 404 y el 403 NO_INSCRITO le tienen que ganar al 400 del body.
const { app, config, modelos, cerrar } = crearAppConBase();

afterAll(async () => {
  await cerrar();
});

const DE_LECCION = { recurso: 'leccion', noEncontrado: 'Lección no encontrada' };

const DE_CURSO = { recurso: 'curso', noEncontrado: 'Curso no encontrado' };

const ENDPOINTS = [
  { metodo: 'get', ruta: (id) => `/api/lecciones/${id}`, ...DE_LECCION },
  { metodo: 'get', ruta: (id) => `/api/cursos/${id}/progreso`, ...DE_CURSO },
  {
    metodo: 'post',
    ruta: (id) => `/api/lecciones/${id}/completar`,
    body: { extra: 1 },
    ...DE_LECCION,
  },
  {
    metodo: 'post',
    ruta: (id) => `/api/lecciones/${id}/intentos`,
    body: { respuestas: 'todas' },
    ...DE_LECCION,
  },
];

const nombre = ({ metodo, ruta }) => `${metodo.toUpperCase()} ${ruta(':id')}`;

function pedir({ metodo, ruta, body }, id, cabecera = {}) {
  const peticion = request(app)[metodo](ruta(id)).set(cabecera);
  return body ? peticion.send(body) : peticion;
}

async function escenario({ estado = 'publicado' } = {}) {
  const instructor = await crearUsuario(modelos, { rol: 'instructor' });
  const inscrito = await crearUsuario(modelos);
  const noInscrito = await crearUsuario(modelos);
  const curso = await crearCurso(modelos, instructor, { estado });
  const leccion = await crearLeccion(modelos, curso);
  await inscribir(modelos, inscrito, curso);
  return { instructor, inscrito, noInscrito, curso, leccion };
}

describe.each(ENDPOINTS.map((endpoint) => [nombre(endpoint), endpoint]))('%s', (_n, endpoint) => {
  const aunque = endpoint.body ? ', aunque el body sea inválido' : '';
  const idDe = (creado) => creado[endpoint.recurso].id;

  it(`sin token responde 401${aunque}`, async () => {
    const creado = await escenario();

    const respuesta = await pedir(endpoint, idDe(creado));

    expect(respuesta.status).toBe(401);
  });

  it(`el instructor dueño del curso recibe 403 SIN_PERMISO${aunque}`, async () => {
    const creado = await escenario();

    const respuesta = await pedir(endpoint, idDe(creado), cabeceraDe(creado.instructor, config));

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.error.code).toBe('SIN_PERMISO');
  });

  it('un id "abc" responde 400 antes de buscar la inscripción o mirar el body', async () => {
    const { noInscrito } = await escenario();

    const respuesta = await pedir(endpoint, 'abc', cabeceraDe(noInscrito, config));

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.details).toEqual([{ campo: 'id', mensaje: expect.any(String) }]);
  });

  it(`un id inexistente responde 404${aunque}`, async () => {
    const { inscrito } = await escenario();

    const respuesta = await pedir(endpoint, 999999, cabeceraDe(inscrito, config));

    expect(respuesta.status).toBe(404);
    expect(respuesta.body.error).toMatchObject({
      code: 'NO_ENCONTRADO',
      message: endpoint.noEncontrado,
    });
  });

  it(`un curso en borrador no existe para el estudiante, aunque esté inscrito: 404${aunque}`, async () => {
    const creado = await escenario({ estado: 'borrador' });

    const respuesta = await pedir(endpoint, idDe(creado), cabeceraDe(creado.inscrito, config));

    expect(respuesta.status).toBe(404);
    expect(respuesta.body.error).toMatchObject({
      code: 'NO_ENCONTRADO',
      message: endpoint.noEncontrado,
    });
  });

  it(`un estudiante no inscrito recibe 403 NO_INSCRITO${aunque}`, async () => {
    const creado = await escenario();

    const respuesta = await pedir(endpoint, idDe(creado), cabeceraDe(creado.noInscrito, config));

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.error.code).toBe('NO_INSCRITO');
  });

  if (!endpoint.body) {
    it('el estudiante inscrito llega al endpoint (la tabla no pasa por rechazar todo)', async () => {
      const creado = await escenario();

      const respuesta = await pedir(endpoint, idDe(creado), cabeceraDe(creado.inscrito, config));

      expect(respuesta.status).toBe(200);
    });
  }
});
