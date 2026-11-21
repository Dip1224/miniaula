import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { crearAppConBase } from './app-de-prueba.js';
import { crearAyudantesDeBloqueo } from './ayudantes/bloqueo.js';
import { crearCurso, crearLeccion, crearPregunta, inscribir } from './ayudantes/cursos.js';
import { cabeceraDe, crearUsuario } from './ayudantes/sesion.js';

const { app, config, modelos, cerrar } = crearAppConBase();
const { mientrasBloqueaElCurso } = crearAyudantesDeBloqueo(modelos);

afterAll(async () => {
  await cerrar();
});

// Curso publicado: 1 contenido → 2 cuestionario → 3 contenido.
async function escenario({ estado = 'publicado' } = {}) {
  const instructor = await crearUsuario(modelos, { rol: 'instructor' });
  const estudiante = await crearUsuario(modelos);
  const curso = await crearCurso(modelos, instructor, { estado });
  const primera = await crearLeccion(modelos, curso, { titulo: 'Qué es Node' });
  const cuestionario = await crearLeccion(modelos, curso, {
    titulo: 'Repaso',
    orden: 2,
    tipo: 'cuestionario',
  });
  await crearPregunta(modelos, cuestionario);
  const ultima = await crearLeccion(modelos, curso, { titulo: 'Cierre', orden: 3 });
  const inscripcion = await inscribir(modelos, estudiante, curso);
  return { instructor, estudiante, curso, primera, cuestionario, ultima, inscripcion };
}

function progreso(inscripcion, leccion, datos = {}) {
  return modelos.Progreso.create({
    inscripcionId: inscripcion.id,
    leccionId: leccion.id,
    completada: false,
    intentos: 0,
    mejorNota: null,
    ...datos,
  });
}

// Deja completadas la 1 y el cuestionario: la última queda disponible.
async function hastaLaUltima({ inscripcion, primera, cuestionario }) {
  await progreso(inscripcion, primera, { completada: true });
  await progreso(inscripcion, cuestionario, { completada: true, intentos: 1, mejorNota: 100 });
}

const completar = (leccion, usuario, body) => {
  const peticion = request(app)
    .post(`/api/lecciones/${leccion.id}/completar`)
    .set(cabeceraDe(usuario, config));
  return body === undefined ? peticion : peticion.send(body);
};

const filasDe = (inscripcion, leccion) =>
  modelos.Progreso.findAll({ where: { inscripcionId: inscripcion.id, leccionId: leccion.id } });

describe('POST /api/lecciones/:id/completar', () => {
  it('completa la primera lección de contenido y abre la siguiente', async () => {
    const { estudiante, primera, cuestionario, inscripcion } = await escenario();

    const res = await completar(primera, estudiante);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      leccionId: primera.id,
      completada: true,
      porcentaje: 33,
      cursoCompletado: false,
    });
    const filas = await filasDe(inscripcion, primera);
    expect(filas.map((f) => f.completada)).toEqual([true]);

    const siguiente = await request(app)
      .get(`/api/lecciones/${cuestionario.id}`)
      .set(cabeceraDe(estudiante, config));
    expect(siguiente.status).toBe(200);
  });

  it('acepta el body vacío o {}', async () => {
    const { estudiante, primera } = await escenario();

    const conObjetoVacio = await completar(primera, estudiante, {});
    const sinBody = await completar(primera, estudiante);

    expect(conObjetoVacio.status).toBe(200);
    expect(sinBody.status).toBe(200);
  });

  it('un campo en el body responde 400 "Campo no permitido" y no escribe nada', async () => {
    const { estudiante, primera, inscripcion } = await escenario();

    const res = await completar(primera, estudiante, { completada: true });

    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([
      { campo: 'completada', mensaje: 'Campo no permitido' },
    ]);
    expect(await filasDe(inscripcion, primera)).toHaveLength(0);
  });

  it('dos completar a la vez: dos 200 iguales y una sola fila de progreso', async () => {
    const { estudiante, primera, inscripcion } = await escenario();

    const [a, b] = await Promise.all([
      completar(primera, estudiante),
      completar(primera, estudiante),
    ]);

    expect([a.status, b.status]).toEqual([200, 200]);
    expect(a.body).toEqual(b.body);
    expect(await filasDe(inscripcion, primera)).toHaveLength(1);
  });

  it('repetirlo es idempotente: misma respuesta y la fila no cambia', async () => {
    const { estudiante, primera, inscripcion } = await escenario();
    const primeraVez = await completar(primera, estudiante);
    const [antes] = await filasDe(inscripcion, primera);

    const segundaVez = await completar(primera, estudiante);
    const [despues] = await filasDe(inscripcion, primera);

    expect(segundaVez.status).toBe(200);
    expect(segundaVez.body).toEqual(primeraVez.body);
    expect(despues.actualizadoEn).toEqual(antes.actualizadoEn);
  });

  it('completa un progreso que ya existía sin completar, sin crear otra fila', async () => {
    const { estudiante, primera, inscripcion } = await escenario();
    await progreso(inscripcion, primera, { completada: false });

    const res = await completar(primera, estudiante);

    expect(res.status).toBe(200);
    const filas = await filasDe(inscripcion, primera);
    expect(filas.map((f) => f.completada)).toEqual([true]);
  });

  it('completar la última marca el curso como completado en la respuesta y en la inscripción', async () => {
    const creado = await escenario();
    await hastaLaUltima(creado);

    const res = await completar(creado.ultima, creado.estudiante);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      leccionId: creado.ultima.id,
      completada: true,
      porcentaje: 100,
      cursoCompletado: true,
    });
    await creado.inscripcion.reload();
    expect(creado.inscripcion.completado).toBe(true);
  });

  it('una lección bloqueada responde 403 LECCION_BLOQUEADA y no escribe nada', async () => {
    const { estudiante, ultima, inscripcion } = await escenario();

    const res = await completar(ultima, estudiante);

    expect(res.status).toBe(403);
    expect(res.body.error).toEqual({
      code: 'LECCION_BLOQUEADA',
      message: 'Completa «Repaso» para abrir esta lección',
      details: null,
    });
    expect(await filasDe(inscripcion, ultima)).toHaveLength(0);
  });

  it('un cuestionario disponible responde 422 LECCION_NO_ES_CONTENIDO y no escribe nada', async () => {
    const { estudiante, primera, cuestionario, inscripcion } = await escenario();
    await progreso(inscripcion, primera, { completada: true });

    const res = await completar(cuestionario, estudiante);

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('LECCION_NO_ES_CONTENIDO');
    expect(await filasDe(inscripcion, cuestionario)).toHaveLength(0);
  });

  it('un cuestionario bloqueado responde primero el 403 de bloqueada', async () => {
    const instructor = await crearUsuario(modelos, { rol: 'instructor' });
    const estudiante = await crearUsuario(modelos);
    const curso = await crearCurso(modelos, instructor, { estado: 'publicado' });
    await crearLeccion(modelos, curso, { titulo: 'Intro' });
    const cuestionario = await crearLeccion(modelos, curso, { orden: 2, tipo: 'cuestionario' });
    await inscribir(modelos, estudiante, curso);

    const res = await completar(cuestionario, estudiante);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('LECCION_BLOQUEADA');
  });

  it('con body de forma inválida sobre una lección bloqueada gana el 400 del body', async () => {
    const { estudiante, ultima } = await escenario();

    const res = await completar(ultima, estudiante, { extra: 1 });

    expect(res.status).toBe(400);
  });

  it('en un curso archivado quien ya estaba inscrito puede seguir completando', async () => {
    const { estudiante, curso, primera } = await escenario();
    await curso.update({ estado: 'archivado' });

    const res = await completar(primera, estudiante);

    expect(res.status).toBe(200);
  });

  it('espera el bloqueo del curso: si mientras tanto se agregó una lección, el curso no queda completado', async () => {
    const creado = await escenario();
    await hastaLaUltima(creado);

    const res = await mientrasBloqueaElCurso(
      creado.curso,
      async (transaction) => {
        await modelos.Leccion.create(
          {
            titulo: 'Nueva',
            tipo: 'contenido',
            contenido: 'Texto',
            orden: 4,
            cursoId: creado.curso.id,
          },
          { transaction },
        );
      },
      () => completar(creado.ultima, creado.estudiante),
    );

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ porcentaje: 75, cursoCompletado: false });
    await creado.inscripcion.reload();
    expect(creado.inscripcion.completado).toBe(false);
  });
});
