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

const valida = {
  enunciado: '¿Cuál es la capital de Francia?',
  opciones: ['Roma', 'París'],
  indiceCorrecto: 1,
};

async function escenario({ estado = 'borrador', tipo = 'cuestionario', preguntas = 0 } = {}) {
  const yo = await crearUsuario(modelos, { rol: 'instructor' });
  const curso = await crearCurso(modelos, yo, { estado });
  const leccion = await crearLeccion(modelos, curso, { tipo, titulo: 'Repaso final' });
  const creadas = [];
  for (let i = 0; i < preguntas; i += 1) {
    creadas.push(await crearPregunta(modelos, leccion));
  }
  return { yo, curso, leccion, preguntas: creadas };
}

async function rendir(curso, leccion) {
  const estudiante = await crearUsuario(modelos);
  const inscripcion = await inscribir(modelos, estudiante, curso);
  await modelos.Progreso.create({
    inscripcionId: inscripcion.id,
    leccionId: leccion.id,
    intentos: 1,
    mejorNota: 50,
  });
}

const { mientrasBloqueaElCurso } = crearAyudantesDeBloqueo(modelos);

const crear = (leccion, usuario, cuerpo) =>
  request(app)
    .post(`/api/lecciones/${leccion.id}/preguntas`)
    .set(cabeceraDe(usuario, config))
    .send(cuerpo);

const editar = (pregunta, usuario, cuerpo) =>
  request(app).put(`/api/preguntas/${pregunta.id}`).set(cabeceraDe(usuario, config)).send(cuerpo);

const leer = (leccion, usuario) =>
  request(app).get(`/api/instructor/lecciones/${leccion.id}`).set(cabeceraDe(usuario, config));

const enLaBase = (leccion) =>
  modelos.Pregunta.scope('conRespuesta').findAll({
    where: { leccionId: leccion.id },
    order: [['id', 'ASC']],
    raw: true,
  });

describe('GET /api/instructor/lecciones/:id', () => {
  it('devuelve la lección con sus preguntas, sin indiceCorrecto', async () => {
    const { yo, leccion, preguntas } = await escenario({ preguntas: 2 });

    const respuesta = await leer(leccion, yo);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toMatchObject({
      id: leccion.id,
      tipo: 'cuestionario',
      notaMinima: 60,
      totalPreguntas: 2,
      rendida: false,
    });
    expect(respuesta.body.preguntas).toEqual(
      preguntas.map(({ id }) => ({ id, enunciado: '¿Cuánto es 1 + 1?', opciones: ['1', '2'] })),
    );
    expect(JSON.stringify(respuesta.body)).not.toContain('indiceCorrecto');
  });

  it('una lección de contenido trae preguntas vacío', async () => {
    const { yo, leccion } = await escenario({ tipo: 'contenido' });

    const respuesta = await leer(leccion, yo);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.preguntas).toEqual([]);
  });

  it('marca rendida cuando algún estudiante ya lo rindió', async () => {
    const { yo, curso, leccion } = await escenario({ estado: 'publicado', preguntas: 1 });
    await rendir(curso, leccion);

    const respuesta = await leer(leccion, yo);

    expect(respuesta.body.rendida).toBe(true);
  });
});

describe('POST /api/lecciones/:id/preguntas', () => {
  it('crea la pregunta, responde 201 sin indiceCorrecto y la guarda con él', async () => {
    const { yo, leccion } = await escenario();

    const respuesta = await crear(leccion, yo, valida);

    expect(respuesta.status).toBe(201);
    expect(respuesta.body).toEqual({
      id: expect.any(Number),
      enunciado: valida.enunciado,
      opciones: valida.opciones,
    });
    const [guardada] = await enLaBase(leccion);
    expect(guardada).toMatchObject({ id: respuesta.body.id, indiceCorrecto: 1 });
  });

  it('recorta los espacios del enunciado y de las opciones', async () => {
    const { yo, leccion } = await escenario();

    const respuesta = await crear(leccion, yo, {
      enunciado: '  ¿Hola?  ',
      opciones: [' a ', 'b '],
      indiceCorrecto: 0,
    });

    expect(respuesta.body).toMatchObject({ enunciado: '¿Hola?', opciones: ['a', 'b'] });
  });

  it('también se puede agregar en un curso publicado', async () => {
    const { yo, leccion } = await escenario({ estado: 'publicado' });

    expect((await crear(leccion, yo, valida)).status).toBe(201);
  });

  it.each([
    ['sin enunciado', { ...valida, enunciado: '   ' }, 'enunciado'],
    ['enunciado de más de 500', { ...valida, enunciado: 'a'.repeat(501) }, 'enunciado'],
    ['una sola opción', { ...valida, opciones: ['Única'], indiceCorrecto: 0 }, 'opciones'],
    ['siete opciones', { ...valida, opciones: ['1', '2', '3', '4', '5', '6', '7'] }, 'opciones'],
    ['opción vacía', { ...valida, opciones: ['Roma', '  '] }, 'opciones.1'],
    ['opción de más de 200', { ...valida, opciones: ['Roma', 'a'.repeat(201)] }, 'opciones.1'],
    ['indiceCorrecto fuera de rango', { ...valida, indiceCorrecto: 2 }, 'indiceCorrecto'],
    ['indiceCorrecto negativo', { ...valida, indiceCorrecto: -1 }, 'indiceCorrecto'],
    ['indiceCorrecto decimal', { ...valida, indiceCorrecto: 0.5 }, 'indiceCorrecto'],
    ['indiceCorrecto de texto', { ...valida, indiceCorrecto: '1' }, 'indiceCorrecto'],
    ['campo de más', { ...valida, leccionId: 99 }, 'leccionId'],
  ])('%s responde 400 y no crea nada', async (_caso, cuerpo, campo) => {
    const { yo, leccion } = await escenario();

    const respuesta = await crear(leccion, yo, cuerpo);

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.code).toBe('VALIDACION');
    expect(respuesta.body.error.details.map((d) => d.campo)).toContain(campo);
    expect(await enLaBase(leccion)).toHaveLength(0);
  });

  it('acepta seis opciones y el índice 5', async () => {
    const { yo, leccion } = await escenario();
    const opciones = ['1', '2', '3', '4', '5', '6'];

    expect((await crear(leccion, yo, { ...valida, opciones, indiceCorrecto: 5 })).status).toBe(201);
  });

  it('una lección de contenido responde 422 LECCION_NO_ES_CUESTIONARIO', async () => {
    const { yo, leccion } = await escenario({ tipo: 'contenido' });

    const respuesta = await crear(leccion, yo, valida);

    expect(respuesta.status).toBe(422);
    expect(respuesta.body).toEqual({
      error: {
        code: 'LECCION_NO_ES_CUESTIONARIO',
        message: 'Solo un cuestionario tiene preguntas',
        details: null,
      },
    });
    expect(await enLaBase(leccion)).toHaveLength(0);
  });

  it('un cuestionario ya rendido responde 422 CURSO_CON_AVANCE y no crea nada', async () => {
    const { yo, curso, leccion } = await escenario({ estado: 'publicado', preguntas: 1 });
    await rendir(curso, leccion);

    const respuesta = await crear(leccion, yo, valida);

    expect(respuesta.status).toBe(422);
    expect(respuesta.body.error).toMatchObject({
      code: 'CURSO_CON_AVANCE',
      message: 'Este cuestionario ya fue rendido: no se pueden cambiar sus preguntas',
    });
    expect(await enLaBase(leccion)).toHaveLength(1);
  });
});

describe('PUT /api/preguntas/:id', () => {
  const nueva = { enunciado: '¿Dos más dos?', opciones: ['3', '4', '5'], indiceCorrecto: 1 };

  it('reemplaza enunciado, opciones e indiceCorrecto y responde sin él', async () => {
    const { yo, leccion, preguntas } = await escenario({ preguntas: 1 });

    const respuesta = await editar(preguntas[0], yo, nueva);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({
      id: preguntas[0].id,
      enunciado: nueva.enunciado,
      opciones: nueva.opciones,
    });
    const [guardada] = await enLaBase(leccion);
    expect(guardada).toMatchObject({ ...nueva, id: preguntas[0].id });
  });

  it('un cuerpo inválido responde 400 y no cambia la pregunta', async () => {
    const { yo, leccion, preguntas } = await escenario({ preguntas: 1 });

    const respuesta = await editar(preguntas[0], yo, { ...nueva, indiceCorrecto: 3 });

    expect(respuesta.status).toBe(400);
    const [guardada] = await enLaBase(leccion);
    expect(guardada).toMatchObject({ enunciado: '¿Cuánto es 1 + 1?', indiceCorrecto: 1 });
  });

  it('un cuestionario ya rendido responde 422 CURSO_CON_AVANCE y no cambia la pregunta', async () => {
    const { yo, curso, leccion, preguntas } = await escenario({
      estado: 'publicado',
      preguntas: 1,
    });
    await rendir(curso, leccion);

    const respuesta = await editar(preguntas[0], yo, nueva);

    expect(respuesta.status).toBe(422);
    expect(respuesta.body.error.code).toBe('CURSO_CON_AVANCE');
    const [guardada] = await enLaBase(leccion);
    expect(guardada.enunciado).toBe('¿Cuánto es 1 + 1?');
  });
});

describe('concurrencia con el bloqueo del curso', () => {
  const nueva = { enunciado: '¿Dos más dos?', opciones: ['3', '4', '5'], indiceCorrecto: 1 };

  it('crear una pregunta a la vez que se rinde el cuestionario espera y responde CURSO_CON_AVANCE', async () => {
    const { yo, curso, leccion } = await escenario({ estado: 'publicado', preguntas: 1 });
    const estudiante = await crearUsuario(modelos);
    const inscripcion = await inscribir(modelos, estudiante, curso);

    const respuesta = await mientrasBloqueaElCurso(
      curso,
      (transaction) =>
        modelos.Progreso.create(
          { inscripcionId: inscripcion.id, leccionId: leccion.id, intentos: 1, mejorNota: 50 },
          { transaction },
        ),
      () => crear(leccion, yo, nueva),
    );

    expect(respuesta.status).toBe(422);
    expect(respuesta.body.error.code).toBe('CURSO_CON_AVANCE');
    expect(await enLaBase(leccion)).toHaveLength(1);
  });

  it('editar una pregunta a la vez que se rinde el cuestionario espera y no la cambia', async () => {
    const { yo, curso, leccion, preguntas } = await escenario({
      estado: 'publicado',
      preguntas: 1,
    });
    const estudiante = await crearUsuario(modelos);
    const inscripcion = await inscribir(modelos, estudiante, curso);

    const respuesta = await mientrasBloqueaElCurso(
      curso,
      (transaction) =>
        modelos.Progreso.create(
          { inscripcionId: inscripcion.id, leccionId: leccion.id, intentos: 1, mejorNota: 50 },
          { transaction },
        ),
      () => editar(preguntas[0], yo, nueva),
    );

    expect(respuesta.status).toBe(422);
    expect(respuesta.body.error.code).toBe('CURSO_CON_AVANCE');
    const [guardada] = await enLaBase(leccion);
    expect(guardada.enunciado).toBe('¿Cuánto es 1 + 1?');
  });

  it('crear en un curso que se borra a la vez responde 404 y no deja la pregunta', async () => {
    const { yo, curso, leccion } = await escenario({ estado: 'borrador' });

    const respuesta = await mientrasBloqueaElCurso(
      curso,
      (transaction) => modelos.Curso.destroy({ where: { id: curso.id }, transaction }),
      () => crear(leccion, yo, nueva),
    );

    expect(respuesta.status).toBe(404);
    expect(await enLaBase(leccion)).toHaveLength(0);
  });

  it('editar una pregunta que otra petición borra a la vez responde 404', async () => {
    const { yo, curso, preguntas } = await escenario({ estado: 'borrador', preguntas: 1 });

    const respuesta = await mientrasBloqueaElCurso(
      curso,
      (transaction) => modelos.Pregunta.destroy({ where: { id: preguntas[0].id }, transaction }),
      () => editar(preguntas[0], yo, nueva),
    );

    expect(respuesta.status).toBe(404);
    expect(respuesta.body.error.message).toBe('Pregunta no encontrada');
  });
});
