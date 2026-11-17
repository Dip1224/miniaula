import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { crearAppConBase } from './app-de-prueba.js';
import { crearAyudantesDeBloqueo } from './ayudantes/bloqueo.js';
import { crearCurso, crearLeccion, crearPregunta, inscribir } from './ayudantes/cursos.js';
import { cabeceraDe, crearUsuario } from './ayudantes/sesion.js';

const { app, config, modelos, cerrar } = crearAppConBase();

afterAll(async () => {
  await cerrar();
});

async function cuestionario({ estado = 'borrador', preguntas = 1 } = {}) {
  const yo = await crearUsuario(modelos, { rol: 'instructor' });
  const curso = await crearCurso(modelos, yo, { estado });
  await crearLeccion(modelos, curso, { orden: 1 });
  const leccion = await crearLeccion(modelos, curso, {
    orden: 2,
    tipo: 'cuestionario',
    titulo: 'Repaso final',
  });
  const creadas = [];
  for (let i = 0; i < preguntas; i += 1) {
    creadas.push(await crearPregunta(modelos, leccion));
  }
  return { yo, curso, leccion, preguntas: creadas };
}

function borrar(pregunta, usuario) {
  return request(app).delete(`/api/preguntas/${pregunta.id}`).set(cabeceraDe(usuario, config));
}

const { mientrasBloqueaElCurso } = crearAyudantesDeBloqueo(modelos);

const totalEnLaBase = (leccion) => modelos.Pregunta.count({ where: { leccionId: leccion.id } });

describe('DELETE /api/preguntas/:id', () => {
  it('borra una pregunta de un cuestionario con más preguntas y responde 204', async () => {
    const { yo, leccion, preguntas } = await cuestionario({ estado: 'publicado', preguntas: 2 });

    const respuesta = await borrar(preguntas[0], yo);

    expect(respuesta.status).toBe(204);
    expect(respuesta.body).toEqual({});
    expect(await totalEnLaBase(leccion)).toBe(1);
  });

  it.each(['publicado', 'archivado'])(
    'la última pregunta de un curso %s responde 422 y no la borra',
    async (estado) => {
      const { yo, leccion, preguntas } = await cuestionario({ estado });

      const respuesta = await borrar(preguntas[0], yo);

      expect(respuesta.status).toBe(422);
      expect(respuesta.body).toEqual({
        error: {
          code: 'CUESTIONARIO_SIN_PREGUNTAS',
          message: 'La lección «Repaso final» no tiene preguntas',
          details: null,
        },
      });
      expect(await totalEnLaBase(leccion)).toBe(1);
    },
  );

  it('en borrador sí se puede borrar la última pregunta', async () => {
    const { yo, leccion, preguntas } = await cuestionario({ estado: 'borrador' });

    const respuesta = await borrar(preguntas[0], yo);

    expect(respuesta.status).toBe(204);
    expect(await totalEnLaBase(leccion)).toBe(0);
  });

  it('con el cuestionario ya rendido responde 422 CURSO_CON_AVANCE aunque queden preguntas', async () => {
    const { yo, curso, leccion, preguntas } = await cuestionario({
      estado: 'publicado',
      preguntas: 2,
    });
    const estudiante = await crearUsuario(modelos);
    const inscripcion = await inscribir(modelos, estudiante, curso);
    await modelos.Progreso.create({
      inscripcionId: inscripcion.id,
      leccionId: leccion.id,
      intentos: 1,
      mejorNota: 50,
    });

    const respuesta = await borrar(preguntas[0], yo);

    expect(respuesta.status).toBe(422);
    expect(respuesta.body.error).toMatchObject({
      code: 'CURSO_CON_AVANCE',
      message: 'Este cuestionario ya fue rendido: no se pueden cambiar sus preguntas',
    });
    expect(await totalEnLaBase(leccion)).toBe(2);
  });

  it('con inscritos que todavía no lo rindieron se puede borrar una pregunta', async () => {
    const { yo, curso, leccion, preguntas } = await cuestionario({
      estado: 'publicado',
      preguntas: 2,
    });
    await inscribir(modelos, await crearUsuario(modelos), curso);

    const respuesta = await borrar(preguntas[1], yo);

    expect(respuesta.status).toBe(204);
    expect(await totalEnLaBase(leccion)).toBe(1);
  });

  it('si el curso se publica a la vez, el borrado espera y ya no puede dejar el cuestionario vacío', async () => {
    const { yo, curso, leccion, preguntas } = await cuestionario({ estado: 'borrador' });

    const respuesta = await mientrasBloqueaElCurso(
      curso,
      (transaction) => curso.update({ estado: 'publicado' }, { transaction }),
      () => borrar(preguntas[0], yo),
    );

    expect(respuesta.status).toBe(422);
    expect(respuesta.body.error.code).toBe('CUESTIONARIO_SIN_PREGUNTAS');
    expect(await totalEnLaBase(leccion)).toBe(1);
  });

  it('dos borrados simultáneos de las dos últimas preguntas dejan una: 204 y 422', async () => {
    const { yo, curso, leccion, preguntas } = await cuestionario({
      estado: 'publicado',
      preguntas: 2,
    });

    const respuestas = await mientrasBloqueaElCurso(
      curso,
      async () => {},
      () => Promise.all(preguntas.map((pregunta) => borrar(pregunta, yo))),
    );

    expect(respuestas.map((r) => r.status).sort()).toEqual([204, 422]);
    expect(await totalEnLaBase(leccion)).toBe(1);
  });

  it('si el cuestionario se rinde a la vez, el borrado espera y responde CURSO_CON_AVANCE', async () => {
    const { yo, curso, leccion, preguntas } = await cuestionario({
      estado: 'publicado',
      preguntas: 2,
    });
    const inscripcion = await inscribir(modelos, await crearUsuario(modelos), curso);

    const respuesta = await mientrasBloqueaElCurso(
      curso,
      (transaction) =>
        modelos.Progreso.create(
          { inscripcionId: inscripcion.id, leccionId: leccion.id, intentos: 1, mejorNota: 50 },
          { transaction },
        ),
      () => borrar(preguntas[0], yo),
    );

    expect(respuesta.status).toBe(422);
    expect(respuesta.body.error.code).toBe('CURSO_CON_AVANCE');
    expect(await totalEnLaBase(leccion)).toBe(2);
  });

  it('dos borrados simultáneos de la misma pregunta dan 204 y 404', async () => {
    const { yo, curso, leccion, preguntas } = await cuestionario({
      estado: 'publicado',
      preguntas: 2,
    });

    const respuestas = await mientrasBloqueaElCurso(
      curso,
      async () => {},
      () => Promise.all([borrar(preguntas[0], yo), borrar(preguntas[0], yo)]),
    );

    expect(respuestas.map((r) => r.status).sort()).toEqual([204, 404]);
    expect(await totalEnLaBase(leccion)).toBe(1);
  });
});
