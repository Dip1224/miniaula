import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { crearAppConBase } from './app-de-prueba.js';
import { crearAyudantesDeBloqueo } from './ayudantes/bloqueo.js';
import { crearCurso, crearLeccion } from './ayudantes/cursos.js';
import { cabeceraDe, crearUsuario } from './ayudantes/sesion.js';

const { app, config, modelos, cerrar } = crearAppConBase();

afterAll(async () => {
  await cerrar();
});

const CAMPOS_INSCRIPCION = ['completado', 'cursoId', 'fechaInscripcion', 'id'];

const { mientrasBloqueaElCurso } = crearAyudantesDeBloqueo(modelos);

async function cursoPublicado(datos = {}) {
  const instructor = await crearUsuario(modelos, { rol: 'instructor' });
  const curso = await crearCurso(modelos, instructor, { estado: 'publicado', ...datos });
  await crearLeccion(modelos, curso, { orden: 1 });
  return curso;
}

function inscribirse(curso, usuario) {
  const peticion = request(app).post(`/api/cursos/${curso.id}/inscripcion`);
  return usuario ? peticion.set(cabeceraDe(usuario, config)) : peticion;
}

function totalDeInscripciones(curso) {
  return modelos.Inscripcion.count({ where: { cursoId: curso.id } });
}

describe('POST /api/cursos/:id/inscripcion', () => {
  it('el estudiante se inscribe en un curso publicado: 201 con la inscripción', async () => {
    const curso = await cursoPublicado();
    const estudiante = await crearUsuario(modelos);

    const respuesta = await inscribirse(curso, estudiante);

    expect(respuesta.status).toBe(201);
    expect(respuesta.body).toMatchObject({ cursoId: curso.id, completado: false });
    expect(Number.isInteger(respuesta.body.id)).toBe(true);
    expect(new Date(respuesta.body.fechaInscripcion).toISOString()).toBe(
      respuesta.body.fechaInscripcion,
    );
    const guardada = await modelos.Inscripcion.findByPk(respuesta.body.id);
    expect(guardada).toMatchObject({ estudianteId: estudiante.id, cursoId: curso.id });
  });

  it('la respuesta trae solo los campos de la inscripción, sin ids de otros usuarios', async () => {
    const curso = await cursoPublicado();
    const estudiante = await crearUsuario(modelos);

    const respuesta = await inscribirse(curso, estudiante);

    expect(Object.keys(respuesta.body).sort()).toEqual(CAMPOS_INSCRIPCION);
    expect(JSON.stringify(respuesta.body)).not.toContain('estudianteId');
    expect(JSON.stringify(respuesta.body)).not.toContain('instructorId');
  });

  it('ignora el body: el estudiante sale del token', async () => {
    const curso = await cursoPublicado();
    const estudiante = await crearUsuario(modelos);
    const otro = await crearUsuario(modelos);

    const respuesta = await inscribirse(curso, estudiante).send({
      estudianteId: otro.id,
      completado: true,
    });

    expect(respuesta.status).toBe(201);
    expect(respuesta.body.completado).toBe(false);
    const guardada = await modelos.Inscripcion.findByPk(respuesta.body.id);
    expect(guardada.estudianteId).toBe(estudiante.id);
    expect(await modelos.Inscripcion.count({ where: { estudianteId: otro.id } })).toBe(0);
  });

  it('un instructor recibe 403, incluso el dueño del curso', async () => {
    const instructor = await crearUsuario(modelos, { rol: 'instructor' });
    const curso = await crearCurso(modelos, instructor, { estado: 'publicado' });

    const respuesta = await inscribirse(curso, instructor);

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.error.code).toBe('SIN_PERMISO');
    expect(await totalDeInscripciones(curso)).toBe(0);
  });

  it('sin token responde 401', async () => {
    const curso = await cursoPublicado();

    const respuesta = await inscribirse(curso);

    expect(respuesta.status).toBe(401);
    expect(respuesta.body.error.code).toBe('NO_AUTENTICADO');
    expect(await totalDeInscripciones(curso)).toBe(0);
  });

  it('un curso en borrador responde 404, igual que uno inexistente', async () => {
    const instructor = await crearUsuario(modelos, { rol: 'instructor' });
    const borrador = await crearCurso(modelos, instructor);
    const estudiante = await crearUsuario(modelos);

    const deBorrador = await inscribirse(borrador, estudiante);
    const inexistente = await inscribirse({ id: 2147483647 }, estudiante);

    expect(deBorrador.status).toBe(404);
    expect(inexistente.status).toBe(404);
    expect(deBorrador.body).toEqual(inexistente.body);
    expect(deBorrador.body.error.code).toBe('NO_ENCONTRADO');
    expect(await totalDeInscripciones(borrador)).toBe(0);
  });

  it('un curso archivado responde 422 CURSO_ARCHIVADO y no inscribe', async () => {
    const curso = await cursoPublicado({ estado: 'archivado' });
    const estudiante = await crearUsuario(modelos);

    const respuesta = await inscribirse(curso, estudiante);

    expect(respuesta.status).toBe(422);
    expect(respuesta.body.error).toMatchObject({ code: 'CURSO_ARCHIVADO', details: null });
    expect(await totalDeInscripciones(curso)).toBe(0);
  });

  it('inscribirse dos veces responde 409 INSCRIPCION_DUPLICADA y deja una sola fila', async () => {
    const curso = await cursoPublicado();
    const estudiante = await crearUsuario(modelos);
    await inscribirse(curso, estudiante);

    const respuesta = await inscribirse(curso, estudiante);

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.error).toMatchObject({ code: 'INSCRIPCION_DUPLICADA', details: null });
    expect(await totalDeInscripciones(curso)).toBe(1);
  });

  it('otro estudiante sí puede inscribirse en el mismo curso, y el mismo en otro curso', async () => {
    const curso = await cursoPublicado();
    const otroCurso = await cursoPublicado();
    const uno = await crearUsuario(modelos);
    const dos = await crearUsuario(modelos);
    await inscribirse(curso, uno);

    expect((await inscribirse(curso, dos)).status).toBe(201);
    expect((await inscribirse(otroCurso, uno)).status).toBe(201);
  });

  it('un id inválido responde 400 sin tocar la base', async () => {
    const estudiante = await crearUsuario(modelos);

    for (const id of ['abc', '0', '-1', '1.5', '99999999999']) {
      const respuesta = await request(app)
        .post(`/api/cursos/${id}/inscripcion`)
        .set(cabeceraDe(estudiante, config));

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.error.code).toBe('VALIDACION');
    }
  });

  it('el 403 de rol gana sobre el 400 del id', async () => {
    const instructor = await crearUsuario(modelos, { rol: 'instructor' });

    const respuesta = await request(app)
      .post('/api/cursos/abc/inscripcion')
      .set(cabeceraDe(instructor, config));

    expect(respuesta.status).toBe(403);
  });

  it('dos peticiones simultáneas del mismo estudiante dan un 201 y un 409', async () => {
    const curso = await cursoPublicado();
    const estudiante = await crearUsuario(modelos);

    const respuestas = await Promise.all([
      inscribirse(curso, estudiante),
      inscribirse(curso, estudiante),
    ]);

    expect(respuestas.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await totalDeInscripciones(curso)).toBe(1);
  });

  it('si el curso se archiva a la vez, la inscripción espera y recibe 422', async () => {
    const curso = await cursoPublicado();
    const estudiante = await crearUsuario(modelos);

    const respuesta = await mientrasBloqueaElCurso(
      curso,
      (transaction) => curso.update({ estado: 'archivado' }, { transaction }),
      () => inscribirse(curso, estudiante),
    );

    expect(respuesta.status).toBe(422);
    expect(respuesta.body.error.code).toBe('CURSO_ARCHIVADO');
    expect(await totalDeInscripciones(curso)).toBe(0);
  });

  it('si el curso se borra a la vez, la inscripción espera y recibe 404 sin dejar filas', async () => {
    const curso = await cursoPublicado();
    const estudiante = await crearUsuario(modelos);

    const respuesta = await mientrasBloqueaElCurso(
      curso,
      (transaction) => modelos.Curso.destroy({ where: { id: curso.id }, transaction }),
      () => inscribirse(curso, estudiante),
    );

    expect(respuesta.status).toBe(404);
    expect(respuesta.body.error.code).toBe('NO_ENCONTRADO');
    expect(await modelos.Inscripcion.count({ where: { estudianteId: estudiante.id } })).toBe(0);
  });
});
