import express from 'express';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { autenticar } from '../src/middlewares/autenticar.js';
import { errores } from '../src/middlewares/errores.js';
import { cargarCursoInscrito, cargarLeccionInscrita } from '../src/middlewares/inscripcion.js';
import { validar } from '../src/middlewares/validar.js';
import { esquemaParamsId } from '../src/utils/parametros.js';
import { crearAppConBase } from './app-de-prueba.js';
import { crearCurso, crearLeccion, inscribir } from './ayudantes/cursos.js';
import { cabeceraDe, crearUsuario } from './ayudantes/sesion.js';

const { config, modelos, cerrar } = crearAppConBase();

afterAll(async () => {
  await cerrar();
});

function crearAppMinima() {
  const app = express();
  app.use((req, _res, next) => {
    req.log = { error: () => {} };
    next();
  });
  const sesion = autenticar({ config, modelos });
  const params = validar({ params: esquemaParamsId });

  app.get('/lecciones/:id', sesion, params, cargarLeccionInscrita({ modelos }), (req, res) =>
    res.json({
      leccionId: req.leccion.id,
      cursoId: req.curso.id,
      inscripcionId: req.inscripcion.id,
    }),
  );
  app.get('/cursos/:id', sesion, params, cargarCursoInscrito({ modelos }), (req, res) =>
    res.json({ cursoId: req.curso.id, inscripcionId: req.inscripcion.id }),
  );
  app.get('/sin-validar/:id', sesion, cargarLeccionInscrita({ modelos }), (_req, res) =>
    res.json({ llego: true }),
  );
  app.get('/sin-sesion/:id', params, cargarCursoInscrito({ modelos }), (_req, res) =>
    res.json({ llego: true }),
  );
  app.use(errores);
  return app;
}

const app = crearAppMinima();

async function crearEscenario({ estado = 'publicado' } = {}) {
  const instructor = await crearUsuario(modelos, { rol: 'instructor' });
  const estudiante = await crearUsuario(modelos);
  const curso = await crearCurso(modelos, instructor, { estado });
  const leccion = await crearLeccion(modelos, curso);
  return { instructor, estudiante, curso, leccion };
}

describe('cargarLeccionInscrita', () => {
  it('deja la lección, el curso y la inscripción del estudiante inscrito', async () => {
    const { estudiante, curso, leccion } = await crearEscenario();
    const inscripcion = await inscribir(modelos, estudiante, curso);

    const res = await request(app)
      .get(`/lecciones/${leccion.id}`)
      .set(cabeceraDe(estudiante, config));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      leccionId: leccion.id,
      cursoId: curso.id,
      inscripcionId: inscripcion.id,
    });
  });

  it('un curso archivado sigue abierto para quien ya estaba inscrito', async () => {
    const { estudiante, curso, leccion } = await crearEscenario();
    await inscribir(modelos, estudiante, curso);
    await curso.update({ estado: 'archivado' });

    const res = await request(app)
      .get(`/lecciones/${leccion.id}`)
      .set(cabeceraDe(estudiante, config));

    expect(res.status).toBe(200);
  });

  it('sin inscripción en ese curso responde 403 NO_INSCRITO', async () => {
    const { instructor, estudiante, leccion } = await crearEscenario();
    const otroCurso = await crearCurso(modelos, instructor, { estado: 'publicado' });
    await inscribir(modelos, estudiante, otroCurso);

    const res = await request(app)
      .get(`/lecciones/${leccion.id}`)
      .set(cabeceraDe(estudiante, config));

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('NO_INSCRITO');
  });

  it('una lección inexistente responde 404', async () => {
    const estudiante = await crearUsuario(modelos);

    const res = await request(app).get('/lecciones/999999').set(cabeceraDe(estudiante, config));

    expect(res.status).toBe(404);
    expect(res.body.error).toMatchObject({
      code: 'NO_ENCONTRADO',
      message: 'Lección no encontrada',
    });
  });

  it('una lección de un curso en borrador responde 404 aunque haya inscripción', async () => {
    const { estudiante, curso, leccion } = await crearEscenario({ estado: 'borrador' });
    await inscribir(modelos, estudiante, curso);

    const res = await request(app)
      .get(`/lecciones/${leccion.id}`)
      .set(cabeceraDe(estudiante, config));

    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe('Lección no encontrada');
  });

  it('sin validar el id antes, falla como error de programación', async () => {
    const { estudiante, leccion } = await crearEscenario();

    const res = await request(app)
      .get(`/sin-validar/${leccion.id}`)
      .set(cabeceraDe(estudiante, config));

    expect(res.status).toBe(500);
  });
});

describe('cargarCursoInscrito', () => {
  it('deja el curso y la inscripción del estudiante inscrito', async () => {
    const { estudiante, curso } = await crearEscenario();
    const inscripcion = await inscribir(modelos, estudiante, curso);

    const res = await request(app).get(`/cursos/${curso.id}`).set(cabeceraDe(estudiante, config));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ cursoId: curso.id, inscripcionId: inscripcion.id });
  });

  it('sin inscripción responde 403 NO_INSCRITO', async () => {
    const { estudiante, curso } = await crearEscenario();

    const res = await request(app).get(`/cursos/${curso.id}`).set(cabeceraDe(estudiante, config));

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('NO_INSCRITO');
  });

  it('un curso inexistente o en borrador responde 404', async () => {
    const { estudiante, curso } = await crearEscenario({ estado: 'borrador' });
    await inscribir(modelos, estudiante, curso);

    const borrador = await request(app)
      .get(`/cursos/${curso.id}`)
      .set(cabeceraDe(estudiante, config));
    const inexistente = await request(app)
      .get('/cursos/999999')
      .set(cabeceraDe(estudiante, config));

    for (const res of [borrador, inexistente]) {
      expect(res.status).toBe(404);
      expect(res.body.error.message).toBe('Curso no encontrado');
    }
  });

  it('sin sesión responde 401', async () => {
    const { curso } = await crearEscenario();

    const res = await request(app).get(`/sin-sesion/${curso.id}`);

    expect(res.status).toBe(401);
  });
});
