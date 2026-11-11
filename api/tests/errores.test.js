import express from 'express';
import { UniqueConstraintError } from 'sequelize';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { crearConexion } from '../src/db/sequelize.js';
import { AppError } from '../src/errors/AppError.js';
import { errores } from '../src/middlewares/errores.js';
import { crearAppDePrueba } from './app-de-prueba.js';
import { crearCurso, crearLeccion, inscribir } from './ayudantes/cursos.js';
import { crearUsuario as crearUsuarioDePrueba } from './ayudantes/sesion.js';

function crearAppQueFalla() {
  const app = express();
  app.use((req, _res, next) => {
    req.log = { error: vi.fn() };
    next();
  });
  app.get('/sincrono', () => {
    throw new Error('detalle interno que no debe salir');
  });
  app.get('/asincrono', async () => {
    throw new Error('detalle interno que no debe salir');
  });
  app.get('/propio', () => {
    throw new AppError(404, 'NO_ENCONTRADO', 'Curso no encontrado');
  });
  app.use(errores);
  return app;
}

describe('ruta inexistente', () => {
  it.each(['get', 'post', 'delete'])('%s responde 404 NO_ENCONTRADO', async (metodo) => {
    const respuesta = await request(crearAppDePrueba())[metodo]('/api/no-existe');

    expect(respuesta.status).toBe(404);
    expect(respuesta.body).toEqual({
      error: { code: 'NO_ENCONTRADO', message: expect.any(String), details: null },
    });
  });
});

describe('JSON mal formado', () => {
  it('responde 400 JSON_INVALIDO y no 500', async () => {
    const respuesta = await request(crearAppDePrueba())
      .post('/api/cualquiera')
      .set('Content-Type', 'application/json')
      .send('{"titulo":');

    expect(respuesta.status).toBe(400);
    expect(respuesta.body).toEqual({
      error: { code: 'JSON_INVALIDO', message: expect.any(String), details: null },
    });
  });
});

describe('errores del cliente que detecta Express', () => {
  it('un cuerpo de más de 100 kB responde 413 y no 500', async () => {
    const respuesta = await request(crearAppDePrueba())
      .post('/api/cualquiera')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ texto: 'x'.repeat(150_000) }));

    expect(respuesta.status).toBe(413);
    expect(respuesta.body).toEqual({
      error: { code: 'CUERPO_DEMASIADO_GRANDE', message: expect.any(String), details: null },
    });
  });

  it('un charset no soportado responde 415 y no 500', async () => {
    const respuesta = await request(crearAppDePrueba())
      .post('/api/cualquiera')
      .set('Content-Type', 'application/json; charset=latin9')
      .send('{"titulo":"x"}');

    expect(respuesta.status).toBe(415);
    expect(respuesta.body).toEqual({
      error: { code: 'TIPO_NO_SOPORTADO', message: expect.any(String), details: null },
    });
  });
});

describe('error desconocido', () => {
  it.each(['/sincrono', '/asincrono'])(
    '%s responde 500 ERROR_INTERNO sin filtrar el detalle',
    async (ruta) => {
      const respuesta = await request(crearAppQueFalla()).get(ruta);

      expect(respuesta.status).toBe(500);
      expect(respuesta.body).toEqual({
        error: { code: 'ERROR_INTERNO', message: 'Error interno del servidor', details: null },
      });
      expect(respuesta.text).not.toContain('detalle interno');
      expect(respuesta.text).not.toContain('at ');
    },
  );
});

describe('AppError', () => {
  it('responde con su status, código y mensaje', async () => {
    const respuesta = await request(crearAppQueFalla()).get('/propio');

    expect(respuesta.status).toBe(404);
    expect(respuesta.body).toEqual({
      error: { code: 'NO_ENCONTRADO', message: 'Curso no encontrado', details: null },
    });
  });
});

function crearAppQueLanza(accion) {
  const app = express();
  app.use((req, _res, next) => {
    req.log = { error: vi.fn() };
    next();
  });
  app.post('/accion', async () => {
    await accion();
  });
  app.use(errores);
  return app;
}

describe('violación de unicidad', () => {
  const { sequelize, modelos } = crearConexion(process.env.DATABASE_URL);

  beforeAll(async () => {
    await sequelize.authenticate();
  });

  afterAll(async () => {
    await sequelize.close();
  });

  function crearUsuario() {
    return modelos.Usuario.create({
      nombre: 'Ana',
      email: 'ana@miniaula.test',
      passwordHash: 'hash',
      rol: 'estudiante',
    });
  }

  it('un email repetido en la base responde 409 EMAIL_DUPLICADO', async () => {
    await crearUsuario();

    const respuesta = await request(crearAppQueLanza(crearUsuario)).post('/accion');

    expect(respuesta.status).toBe(409);
    expect(respuesta.body).toEqual({
      error: { code: 'EMAIL_DUPLICADO', message: expect.any(String), details: null },
    });
  });

  it('otra restricción única responde 409 CONFLICTO', async () => {
    const lanzar = () => {
      throw new UniqueConstraintError({ parent: { constraint: 'otra_restriccion_unica' } });
    };

    const respuesta = await request(crearAppQueLanza(lanzar)).post('/accion');

    expect(respuesta.status).toBe(409);
    expect(respuesta.body).toEqual({
      error: { code: 'CONFLICTO', message: expect.any(String), details: null },
    });
  });
});

describe('violación de clave foránea al borrar', () => {
  const { sequelize, modelos } = crearConexion(process.env.DATABASE_URL);

  beforeAll(async () => {
    await sequelize.authenticate();
  });

  afterAll(async () => {
    await sequelize.close();
  });

  async function cursoConInscrito() {
    const instructor = await crearUsuarioDePrueba(modelos, { rol: 'instructor' });
    const curso = await crearCurso(modelos, instructor);
    const leccion = await crearLeccion(modelos, curso);
    const inscripcion = await inscribir(modelos, await crearUsuarioDePrueba(modelos), curso);
    return { instructor, curso, leccion, inscripcion };
  }

  it('borrar un curso con inscritos por el modelo responde 422 CURSO_CON_INSCRITOS', async () => {
    const { curso } = await cursoConInscrito();

    const respuesta = await request(crearAppQueLanza(() => curso.destroy())).post('/accion');

    expect(respuesta.status).toBe(422);
    expect(respuesta.body).toEqual({
      error: {
        code: 'CURSO_CON_INSCRITOS',
        message: 'El curso tiene estudiantes inscritos: no se puede eliminar; puedes archivarlo',
        details: null,
      },
    });
    expect(await modelos.Curso.findByPk(curso.id)).not.toBeNull();
  });

  it('borrar una lección con progreso por el modelo responde 422 CURSO_CON_AVANCE', async () => {
    const { leccion, inscripcion } = await cursoConInscrito();
    await modelos.Progreso.create({ inscripcionId: inscripcion.id, leccionId: leccion.id });

    const respuesta = await request(crearAppQueLanza(() => leccion.destroy())).post('/accion');

    expect(respuesta.status).toBe(422);
    expect(respuesta.body).toEqual({
      error: {
        code: 'CURSO_CON_AVANCE',
        message:
          'El curso tiene estudiantes inscritos: no se pueden eliminar ni reordenar lecciones',
        details: null,
      },
    });
  });

  it('una inscripción en un curso que ya no existe responde 500, no CURSO_CON_INSCRITOS', async () => {
    const estudiante = await crearUsuarioDePrueba(modelos);

    const respuesta = await request(
      crearAppQueLanza(() =>
        modelos.Inscripcion.create({ estudianteId: estudiante.id, cursoId: 999999 }),
      ),
    ).post('/accion');

    expect(respuesta.status).toBe(500);
    expect(respuesta.body.error.code).toBe('ERROR_INTERNO');
  });

  it('un progreso de una lección que ya no existe responde 500, no CURSO_CON_AVANCE', async () => {
    const { inscripcion } = await cursoConInscrito();

    const respuesta = await request(
      crearAppQueLanza(() =>
        modelos.Progreso.create({ inscripcionId: inscripcion.id, leccionId: 999999 }),
      ),
    ).post('/accion');

    expect(respuesta.status).toBe(500);
    expect(respuesta.body.error.code).toBe('ERROR_INTERNO');
  });

  it('una clave foránea que no está en la tabla sigue respondiendo 500', async () => {
    const { instructor } = await cursoConInscrito();

    const respuesta = await request(crearAppQueLanza(() => instructor.destroy())).post('/accion');

    expect(respuesta.status).toBe(500);
    expect(respuesta.body.error.code).toBe('ERROR_INTERNO');
  });
});
