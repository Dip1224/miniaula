import express from 'express';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { autenticar } from '../src/middlewares/autenticar.js';
import {
  cargarCursoPropio,
  cargarLeccionPropia,
  cargarPreguntaPropia,
} from '../src/middlewares/duenio.js';
import { errores } from '../src/middlewares/errores.js';
import { validar } from '../src/middlewares/validar.js';
import { esquemaParamsId } from '../src/utils/parametros.js';
import { crearAppConBase } from './app-de-prueba.js';
import { cabeceraDe, crearUsuario } from './ayudantes/sesion.js';

const { config, modelos, cerrar } = crearAppConBase();

afterAll(async () => {
  await cerrar();
});

let erroresRegistrados;

beforeEach(() => {
  erroresRegistrados = [];
});

function crearAppMinima() {
  const app = express();
  app.use((req, _res, next) => {
    req.log = { error: ({ err }) => erroresRegistrados.push(err) };
    next();
  });
  const sesion = autenticar({ config, modelos });
  const params = validar({ params: esquemaParamsId });

  app.get('/cursos/:id', sesion, params, cargarCursoPropio({ modelos }), (req, res) =>
    res.json({ cursoId: req.curso.id }),
  );
  app.get('/lecciones/:id', sesion, params, cargarLeccionPropia({ modelos }), (req, res) =>
    res.json({ leccionId: req.leccion.id, cursoId: req.curso.id }),
  );
  app.get('/preguntas/:id', sesion, params, cargarPreguntaPropia({ modelos }), (req, res) =>
    res.json({
      preguntaId: req.pregunta.id,
      leccionId: req.leccion.id,
      cursoId: req.curso.id,
      pregunta: req.pregunta.get({ plain: true }),
    }),
  );
  app.get('/sin-validar/:id', sesion, cargarCursoPropio({ modelos }), (_req, res) =>
    res.json({ llego: true }),
  );
  app.get('/sin-sesion/:id', params, cargarCursoPropio({ modelos }), (_req, res) =>
    res.json({ llego: true }),
  );
  app.use(errores);
  return app;
}

const app = crearAppMinima();

async function crearEscenario() {
  const duenio = await crearUsuario(modelos, { rol: 'instructor' });
  const ajeno = await crearUsuario(modelos, { rol: 'instructor' });
  const curso = await modelos.Curso.create({
    titulo: 'Node desde cero',
    categoria: 'programacion',
    nivel: 'basico',
    instructorId: duenio.id,
  });
  const leccion = await modelos.Leccion.create({
    titulo: 'Repaso',
    tipo: 'cuestionario',
    orden: 1,
    notaMinima: 60,
    cursoId: curso.id,
  });
  const pregunta = await modelos.Pregunta.create({
    enunciado: '¿Qué imprime console.log(1 + 1)?',
    opciones: ['11', '2'],
    indiceCorrecto: 1,
    leccionId: leccion.id,
  });
  return { duenio, ajeno, curso, leccion, pregunta };
}

describe('dueño del recurso', () => {
  it('un curso de otro instructor responde 403 SIN_PERMISO', async () => {
    const { ajeno, curso } = await crearEscenario();

    const respuesta = await request(app).get(`/cursos/${curso.id}`).set(cabeceraDe(ajeno, config));

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.error.code).toBe('SIN_PERMISO');
  });

  it('una lección de un curso ajeno responde 403', async () => {
    const { ajeno, leccion } = await crearEscenario();

    const respuesta = await request(app)
      .get(`/lecciones/${leccion.id}`)
      .set(cabeceraDe(ajeno, config));

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.error.code).toBe('SIN_PERMISO');
  });

  it('una pregunta de una lección ajena responde 403', async () => {
    const { ajeno, pregunta } = await crearEscenario();

    const respuesta = await request(app)
      .get(`/preguntas/${pregunta.id}`)
      .set(cabeceraDe(ajeno, config));

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.error.code).toBe('SIN_PERMISO');
  });

  it('el curso propio queda en req.curso', async () => {
    const { duenio, curso } = await crearEscenario();

    const respuesta = await request(app).get(`/cursos/${curso.id}`).set(cabeceraDe(duenio, config));

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({ cursoId: curso.id });
  });

  it('la lección propia deja la lección y su curso', async () => {
    const { duenio, curso, leccion } = await crearEscenario();

    const respuesta = await request(app)
      .get(`/lecciones/${leccion.id}`)
      .set(cabeceraDe(duenio, config));

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({ leccionId: leccion.id, cursoId: curso.id });
  });

  it('la pregunta propia se carga sin indiceCorrecto', async () => {
    const { duenio, curso, leccion, pregunta } = await crearEscenario();

    const respuesta = await request(app)
      .get(`/preguntas/${pregunta.id}`)
      .set(cabeceraDe(duenio, config));

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toMatchObject({
      preguntaId: pregunta.id,
      leccionId: leccion.id,
      cursoId: curso.id,
    });
    expect(respuesta.body.pregunta).not.toHaveProperty('indiceCorrecto');
    expect(JSON.stringify(respuesta.body)).not.toContain('indiceCorrecto');
  });
});

describe('recurso inexistente', () => {
  it.each([
    ['/cursos/999999', 'Curso no encontrado'],
    ['/lecciones/999999', 'Lección no encontrada'],
    ['/preguntas/999999', 'Pregunta no encontrada'],
  ])('%s responde 404 NO_ENCONTRADO', async (ruta, mensaje) => {
    const { duenio } = await crearEscenario();

    const respuesta = await request(app).get(ruta).set(cabeceraDe(duenio, config));

    expect(respuesta.status).toBe(404);
    expect(respuesta.body).toEqual({
      error: { code: 'NO_ENCONTRADO', message: mensaje, details: null },
    });
  });

  it('el id más grande que admite la base responde 404, no 500', async () => {
    const { duenio } = await crearEscenario();

    const respuesta = await request(app).get('/cursos/2147483647').set(cabeceraDe(duenio, config));

    expect(respuesta.status).toBe(404);
  });
});

describe('id de la ruta', () => {
  it.each(['abc', '0', '-1', '2147483648', '99999999999', '1e3', '0x10', '1.0', '%207%20', '07'])(
    '"%s" responde 400 VALIDACION con campo id',
    async (id) => {
      const { duenio } = await crearEscenario();

      const respuesta = await request(app).get(`/cursos/${id}`).set(cabeceraDe(duenio, config));

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.error.code).toBe('VALIDACION');
      expect(respuesta.body.error.details).toEqual([{ campo: 'id', mensaje: expect.any(String) }]);
    },
  );
});

describe('cadena mal armada', () => {
  it('sin validar antes, el cargador lanza un error de programación (500)', async () => {
    const { duenio, curso } = await crearEscenario();

    const respuesta = await request(app)
      .get(`/sin-validar/${curso.id}`)
      .set(cabeceraDe(duenio, config));

    expect(respuesta.status).toBe(500);
    expect(respuesta.body.error.code).toBe('ERROR_INTERNO');
    expect(erroresRegistrados).toHaveLength(1);
    expect(erroresRegistrados[0].message).toMatch(/validar/);
  });

  it('sin autenticar antes, responde 401 y no carga nada', async () => {
    const { curso } = await crearEscenario();

    const respuesta = await request(app).get(`/sin-sesion/${curso.id}`);

    expect(respuesta.status).toBe(401);
    expect(respuesta.body.error.code).toBe('NO_AUTENTICADO');
  });
});
