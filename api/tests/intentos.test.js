import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { crearAppConBase } from './app-de-prueba.js';
import { crearAyudantesDeBloqueo } from './ayudantes/bloqueo.js';
import { crearCurso, crearLeccion, inscribir } from './ayudantes/cursos.js';
import { cabeceraDe, crearUsuario } from './ayudantes/sesion.js';

const { app, config, modelos, cerrar } = crearAppConBase();
const { mientrasBloqueaElCurso, sesionDe, esperarBloqueadoPor } = crearAyudantesDeBloqueo(modelos);

afterAll(async () => {
  await cerrar();
});

// Preguntas de 3 opciones; la correcta de cada una es `correctas[i]`.
async function crearPreguntas(leccion, correctas) {
  const creadas = [];
  for (const [i, indiceCorrecto] of correctas.entries()) {
    creadas.push(
      await modelos.Pregunta.create({
        enunciado: `Pregunta ${i + 1}`,
        opciones: ['A', 'B', 'C'],
        indiceCorrecto,
        leccionId: leccion.id,
      }),
    );
  }
  return creadas;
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

// Curso publicado: 1 contenido (completada) → 2 cuestionario (nota mínima 60) → 3 contenido, salvo `sinCierre`.
// El cuestionario queda disponible.
async function escenario({ correctas = [0, 1, 2], sinCierre = false, estado = 'publicado' } = {}) {
  const instructor = await crearUsuario(modelos, { rol: 'instructor' });
  const estudiante = await crearUsuario(modelos);
  const curso = await crearCurso(modelos, instructor, { estado });
  const primera = await crearLeccion(modelos, curso, { titulo: 'Qué es Node' });
  const cuestionario = await crearLeccion(modelos, curso, {
    titulo: 'Repaso',
    orden: 2,
    tipo: 'cuestionario',
    notaMinima: 60,
  });
  const preguntas = await crearPreguntas(cuestionario, correctas);
  const ultima = sinCierre
    ? null
    : await crearLeccion(modelos, curso, { titulo: 'Cierre', orden: 3 });
  const inscripcion = await inscribir(modelos, estudiante, curso);
  await progreso(inscripcion, primera, { completada: true });
  return { instructor, estudiante, curso, primera, cuestionario, preguntas, ultima, inscripcion };
}

// Responde bien las primeras `buenas` preguntas y mal el resto.
function respuestas(preguntas, buenas = preguntas.length) {
  return preguntas.map((p, i) => ({
    preguntaId: p.id,
    indice: i < buenas ? p.get('indiceCorrecto') : (p.get('indiceCorrecto') + 1) % 3,
  }));
}

const rendir = (leccion, usuario, body) =>
  request(app)
    .post(`/api/lecciones/${leccion.id}/intentos`)
    .set(cabeceraDe(usuario, config))
    .send(body);

const filasDe = (inscripcion, leccion) =>
  modelos.Progreso.findAll({
    where: { inscripcionId: inscripcion.id, leccionId: leccion.id },
    raw: true,
  });

const estadoDe = async (inscripcion, leccion) =>
  (await filasDe(inscripcion, leccion)).map(({ completada, intentos, mejorNota }) => ({
    completada,
    intentos,
    mejorNota,
  }));

describe('POST /api/lecciones/:id/intentos', () => {
  it('3 preguntas y 2 correctas: nota 67, aprueba con mínima 60 y guarda el progreso', async () => {
    const { estudiante, cuestionario, preguntas, inscripcion } = await escenario();

    const res = await rendir(cuestionario, estudiante, { respuestas: respuestas(preguntas, 2) });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      nota: 67,
      aprobadoEnEsteIntento: true,
      aprobado: true,
      notaMinima: 60,
      intento: 1,
      intentosRestantes: 2,
      mejorNota: 67,
      cursoCompletado: false,
    });
    expect(JSON.stringify(res.body)).not.toContain('indiceCorrecto');
    expect(await estadoDe(inscripcion, cuestionario)).toEqual([
      { completada: true, intentos: 1, mejorNota: 67 },
    ]);
  });

  it('reprobar suma el intento pero no completa: la siguiente sigue bloqueada', async () => {
    const { estudiante, cuestionario, preguntas, ultima, inscripcion } = await escenario();

    const res = await rendir(cuestionario, estudiante, { respuestas: respuestas(preguntas, 1) });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      nota: 33,
      aprobadoEnEsteIntento: false,
      aprobado: false,
      intento: 1,
      intentosRestantes: 2,
      mejorNota: 33,
    });
    expect(await estadoDe(inscripcion, cuestionario)).toEqual([
      { completada: false, intentos: 1, mejorNota: 33 },
    ]);
    const siguiente = await request(app)
      .get(`/api/lecciones/${ultima.id}`)
      .set(cabeceraDe(estudiante, config));
    expect(siguiente.status).toBe(403);
  });

  it('la nota igual a la mínima aprueba: 3 de 5 es 60 con mínima 60 y abre la siguiente', async () => {
    const { estudiante, cuestionario, preguntas, ultima, inscripcion } = await escenario({
      correctas: [0, 1, 2, 0, 1],
    });

    const res = await rendir(cuestionario, estudiante, { respuestas: respuestas(preguntas, 3) });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      nota: 60,
      aprobadoEnEsteIntento: true,
      aprobado: true,
      notaMinima: 60,
      intento: 1,
      intentosRestantes: 2,
      mejorNota: 60,
      cursoCompletado: false,
    });
    expect(await estadoDe(inscripcion, cuestionario)).toEqual([
      { completada: true, intentos: 1, mejorNota: 60 },
    ]);
    const siguiente = await request(app)
      .get(`/api/lecciones/${ultima.id}`)
      .set(cabeceraDe(estudiante, config));
    expect(siguiente.status).toBe(200);
  });

  it('aprobar con 80 y repetir con 40: sigue aprobado con mejor nota 80', async () => {
    const { estudiante, cuestionario, preguntas, inscripcion } = await escenario({
      correctas: [0, 1, 2, 0, 1],
    });
    await rendir(cuestionario, estudiante, { respuestas: respuestas(preguntas, 4) });

    const res = await rendir(cuestionario, estudiante, { respuestas: respuestas(preguntas, 2) });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      nota: 40,
      aprobadoEnEsteIntento: false,
      aprobado: true,
      notaMinima: 60,
      intento: 2,
      intentosRestantes: 1,
      mejorNota: 80,
      cursoCompletado: false,
    });
    expect(await estadoDe(inscripcion, cuestionario)).toEqual([
      { completada: true, intentos: 2, mejorNota: 80 },
    ]);
  });

  it('aprobar el último cuestionario completa el curso en la respuesta y en la inscripción', async () => {
    const { estudiante, cuestionario, preguntas, inscripcion } = await escenario({
      sinCierre: true,
    });

    const res = await rendir(cuestionario, estudiante, { respuestas: respuestas(preguntas) });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ nota: 100, aprobado: true, cursoCompletado: true });
    await inscripcion.reload();
    expect(inscripcion.completado).toBe(true);
  });

  it('reprobar después de haber aprobado no descompleta la lección ni el curso', async () => {
    const { estudiante, cuestionario, preguntas, inscripcion } = await escenario({
      sinCierre: true,
    });
    await rendir(cuestionario, estudiante, { respuestas: respuestas(preguntas) });

    const res = await rendir(cuestionario, estudiante, { respuestas: respuestas(preguntas, 0) });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ nota: 0, aprobado: true, cursoCompletado: true });
    await inscripcion.reload();
    expect(inscripcion.completado).toBe(true);
  });

  it('el cuarto intento responde 422 INTENTOS_AGOTADOS y no cambia el progreso', async () => {
    const { estudiante, cuestionario, preguntas, inscripcion } = await escenario();
    await progreso(inscripcion, cuestionario, { intentos: 3, mejorNota: 33 });

    const res = await rendir(cuestionario, estudiante, { respuestas: respuestas(preguntas) });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('INTENTOS_AGOTADOS');
    expect(await estadoDe(inscripcion, cuestionario)).toEqual([
      { completada: false, intentos: 3, mejorNota: 33 },
    ]);
  });

  it('el cuarto intento con respuestas inválidas también responde 422, no 400', async () => {
    const { estudiante, cuestionario, preguntas, inscripcion } = await escenario();
    await progreso(inscripcion, cuestionario, { intentos: 3, mejorNota: 33 });

    const res = await rendir(cuestionario, estudiante, {
      respuestas: respuestas(preguntas).slice(1),
    });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('INTENTOS_AGOTADOS');
  });

  describe('respuestas que no calzan con las preguntas de la lección: 400 y el progreso no cambia', () => {
    const casos = [
      [
        'una pregunta de más',
        async ({ preguntas }) => [...respuestas(preguntas), { preguntaId: 999999, indice: 0 }],
        'respuestas',
      ],
      [
        'una pregunta de menos',
        async ({ preguntas }) => respuestas(preguntas).slice(1),
        'respuestas',
      ],
      [
        'una pregunta de otra lección',
        async ({ curso, preguntas }) => {
          const otra = await crearLeccion(modelos, curso, { orden: 4, tipo: 'cuestionario' });
          const [ajena] = await crearPreguntas(otra, [0]);
          return [...respuestas(preguntas).slice(1), { preguntaId: ajena.id, indice: 0 }];
        },
        'respuestas',
      ],
      [
        'un índice fuera de rango',
        async ({ preguntas }) => {
          const lista = respuestas(preguntas);
          lista[1] = { ...lista[1], indice: 3 };
          return lista;
        },
        'respuestas.1.indice',
      ],
    ];

    it.each(casos)('%s', async (_nombre, armar, campo) => {
      const creado = await escenario();
      await progreso(creado.inscripcion, creado.cuestionario, { intentos: 1, mejorNota: 33 });

      const res = await rendir(creado.cuestionario, creado.estudiante, {
        respuestas: await armar(creado),
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatchObject({
        code: 'VALIDACION',
        details: [{ campo, mensaje: expect.any(String) }],
      });
      expect(await estadoDe(creado.inscripcion, creado.cuestionario)).toEqual([
        { completada: false, intentos: 1, mejorNota: 33 },
      ]);
    });
  });

  describe('body con forma inválida: 400 antes de calificar', () => {
    const casos = [
      ['sin respuestas', () => ({})],
      ['un campo de más', (preguntas) => ({ respuestas: respuestas(preguntas), extra: 1 })],
      [
        'una pregunta repetida',
        (preguntas) => ({ respuestas: [...respuestas(preguntas), respuestas(preguntas)[0]] }),
      ],
      [
        'un índice negativo',
        (preguntas) => ({ respuestas: [{ preguntaId: preguntas[0].id, indice: -1 }] }),
      ],
      [
        'un índice no entero',
        (preguntas) => ({ respuestas: [{ preguntaId: preguntas[0].id, indice: 1.5 }] }),
      ],
      [
        'un campo de más en una respuesta',
        (preguntas) => ({ respuestas: [{ preguntaId: preguntas[0].id, indice: 0, correcta: 0 }] }),
      ],
    ];

    it.each(casos)('%s', async (_nombre, armar) => {
      const { estudiante, cuestionario, preguntas, inscripcion } = await escenario();

      const res = await rendir(cuestionario, estudiante, armar(preguntas));

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDACION');
      expect(await filasDe(inscripcion, cuestionario)).toHaveLength(0);
    });
  });

  it('una pregunta repetida señala la respuesta repetida', async () => {
    const { estudiante, cuestionario, preguntas } = await escenario();
    const lista = respuestas(preguntas);

    const res = await rendir(cuestionario, estudiante, { respuestas: [...lista, lista[0]] });

    expect(res.body.error.details).toEqual([
      { campo: `respuestas.${lista.length}.preguntaId`, mensaje: expect.any(String) },
    ]);
  });

  it('un cuestionario bloqueado responde 403 LECCION_BLOQUEADA y no escribe nada', async () => {
    const { estudiante, primera, cuestionario, preguntas, inscripcion } = await escenario();
    await modelos.Progreso.update(
      { completada: false },
      { where: { inscripcionId: inscripcion.id, leccionId: primera.id } },
    );

    const res = await rendir(cuestionario, estudiante, { respuestas: respuestas(preguntas) });

    expect(res.status).toBe(403);
    expect(res.body.error).toEqual({
      code: 'LECCION_BLOQUEADA',
      message: 'Completa «Qué es Node» para abrir esta lección',
      details: null,
    });
    expect(await filasDe(inscripcion, cuestionario)).toHaveLength(0);
  });

  it('una lección de contenido responde 422 LECCION_NO_ES_CUESTIONARIO', async () => {
    const { estudiante, primera, inscripcion } = await escenario();

    const res = await rendir(primera, estudiante, { respuestas: [] });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('LECCION_NO_ES_CUESTIONARIO');
    expect(await estadoDe(inscripcion, primera)).toEqual([
      { completada: true, intentos: 0, mejorNota: null },
    ]);
  });

  it('un cuestionario sin preguntas responde 422 CUESTIONARIO_SIN_PREGUNTAS', async () => {
    const { estudiante, cuestionario, inscripcion } = await escenario({ correctas: [] });

    const res = await rendir(cuestionario, estudiante, { respuestas: [] });

    expect(res.status).toBe(422);
    expect(res.body.error).toMatchObject({
      code: 'CUESTIONARIO_SIN_PREGUNTAS',
      message: 'La lección «Repaso» no tiene preguntas',
    });
    expect(await filasDe(inscripcion, cuestionario)).toHaveLength(0);
  });

  it('en un curso archivado quien ya estaba inscrito puede seguir rindiendo', async () => {
    const { estudiante, curso, cuestionario, preguntas } = await escenario();
    await curso.update({ estado: 'archivado' });

    const res = await rendir(cuestionario, estudiante, { respuestas: respuestas(preguntas) });

    expect(res.status).toBe(201);
  });

  it('el GET de la lección refleja el intento', async () => {
    const { estudiante, cuestionario, preguntas } = await escenario();
    await rendir(cuestionario, estudiante, { respuestas: respuestas(preguntas, 1) });

    const res = await request(app)
      .get(`/api/lecciones/${cuestionario.id}`)
      .set(cabeceraDe(estudiante, config));

    expect(res.body).toMatchObject({
      intentos: 1,
      intentosRestantes: 2,
      mejorNota: 33,
      aprobado: false,
    });
  });

  describe('bajo el bloqueo del curso', () => {
    it('dos intentos a la vez cuando queda uno: un 201 y un 422, y quedan 3 intentos', async () => {
      const { curso, estudiante, cuestionario, preguntas, inscripcion } = await escenario();
      await progreso(inscripcion, cuestionario, { intentos: 2, mejorNota: 33 });
      const body = { respuestas: respuestas(preguntas, 1) };

      const resultados = await mientrasBloqueaElCurso(
        curso,
        async () => {},
        () =>
          Promise.all([
            rendir(cuestionario, estudiante, body),
            rendir(cuestionario, estudiante, body),
          ]),
        { esperando: 2 },
      );

      expect(resultados.map((r) => r.status).sort()).toEqual([201, 422]);
      expect(resultados.find((r) => r.status === 422).body.error.code).toBe('INTENTOS_AGOTADOS');
      expect(await estadoDe(inscripcion, cuestionario)).toEqual([
        { completada: false, intentos: 3, mejorNota: 33 },
      ]);
    });

    it('un intento que espera mientras el instructor edita una pregunta se califica con la editada', async () => {
      const { curso, estudiante, cuestionario, preguntas } = await escenario();
      const [primeraPregunta] = preguntas;
      const lista = respuestas(preguntas);
      lista[0] = { ...lista[0], indice: 2 };

      const res = await mientrasBloqueaElCurso(
        curso,
        async (transaction) => {
          await modelos.Pregunta.update(
            { indiceCorrecto: 2 },
            { where: { id: primeraPregunta.id }, transaction },
          );
        },
        () => rendir(cuestionario, estudiante, { respuestas: lista }),
      );

      expect(res.status).toBe(201);
      expect(res.body.nota).toBe(100);
    });

    it('editar una pregunta que espera detrás de un primer intento responde 422 CURSO_CON_AVANCE', async () => {
      const { instructor, curso, estudiante, cuestionario, preguntas } = await escenario();
      const transaccion = await modelos.Curso.sequelize.transaction();
      let intento;
      let edicion;
      try {
        const pid = await sesionDe(transaccion);
        await modelos.Curso.findByPk(curso.id, {
          transaction: transaccion,
          lock: transaccion.LOCK.UPDATE,
        });
        // El intento entra primero a la cola del curso y la edición queda detrás de él.
        intento = rendir(cuestionario, estudiante, { respuestas: respuestas(preguntas) }).then(
          (r) => r,
        );
        await esperarBloqueadoPor(pid, 1);
        edicion = request(app)
          .put(`/api/preguntas/${preguntas[0].id}`)
          .set(cabeceraDe(instructor, config))
          .send({ enunciado: 'Otra', opciones: ['A', 'B', 'C'], indiceCorrecto: 0 })
          .then((r) => r);
        await esperarBloqueadoPor(pid, 2);
        await transaccion.commit();
      } catch (error) {
        if (!transaccion.finished) {
          await transaccion.rollback();
        }
        await Promise.allSettled([intento, edicion]);
        throw error;
      }

      const [resIntento, resEdicion] = await Promise.all([intento, edicion]);
      expect(resIntento.status).toBe(201);
      expect(resEdicion.status).toBe(422);
      expect(resEdicion.body.error.code).toBe('CURSO_CON_AVANCE');
      const pregunta = await modelos.Pregunta.findByPk(preguntas[0].id);
      expect(pregunta.enunciado).toBe('Pregunta 1');
    });
  });
});
