import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { crearAppConBase } from './app-de-prueba.js';
import { crearCurso, crearLeccion, inscribir } from './ayudantes/cursos.js';
import { cabeceraDe, crearUsuario } from './ayudantes/sesion.js';

const { app, config, modelos, cerrar } = crearAppConBase();
const { sequelize } = modelos.Curso;

afterAll(async () => {
  await cerrar();
});

const CAMPOS_LECCION_INSTRUCTOR = [
  'contenido',
  'id',
  'notaMinima',
  'orden',
  'rendida',
  'tipo',
  'titulo',
  'totalPreguntas',
  'videoUrl',
];

const contenidoValido = {
  tipo: 'contenido',
  titulo: 'Qué es Node',
  contenido: 'Node ejecuta JavaScript fuera del navegador.',
  videoUrl: 'https://videos.miniaula.test/node',
};

const cuestionarioValido = { tipo: 'cuestionario', titulo: 'Repaso', notaMinima: 70 };

async function instructor() {
  return crearUsuario(modelos, { rol: 'instructor' });
}

function crear(curso, usuario, body) {
  return request(app)
    .post(`/api/cursos/${curso.id}/lecciones`)
    .set(cabeceraDe(usuario, config))
    .send(body);
}

function editar(leccion, usuario, body) {
  return request(app)
    .put(`/api/lecciones/${leccion.id}`)
    .set(cabeceraDe(usuario, config))
    .send(body);
}

function borrar(leccion, usuario) {
  return request(app).delete(`/api/lecciones/${leccion.id}`).set(cabeceraDe(usuario, config));
}

async function cursoConLecciones(yo, cantidad, datosCurso = {}) {
  const curso = await crearCurso(modelos, yo, datosCurso);
  const lecciones = [];
  for (let orden = 1; orden <= cantidad; orden += 1) {
    lecciones.push(await crearLeccion(modelos, curso, { orden }));
  }
  return { curso, lecciones };
}

async function ordenEnLaBase(curso) {
  const filas = await modelos.Leccion.findAll({
    where: { cursoId: curso.id },
    order: [['orden', 'ASC']],
  });
  return filas.map(({ id, orden }) => ({ id, orden }));
}

async function rendirCuestionario(leccion, curso) {
  const inscripcion = await inscribir(modelos, await crearUsuario(modelos), curso);
  await modelos.Progreso.create({
    inscripcionId: inscripcion.id,
    leccionId: leccion.id,
    intentos: 1,
    mejorNota: 40,
  });
  return inscripcion;
}

const ESPERA_MAXIMA_MS = 5000;

async function sesionDe(transaction) {
  const [[{ pid }]] = await sequelize.query('SELECT pg_backend_pid() AS pid', { transaction });
  return pid;
}

async function esperarBloqueadoPor(pid) {
  const limite = Date.now() + ESPERA_MAXIMA_MS;
  while (Date.now() < limite) {
    const [[{ esperando }]] = await sequelize.query(
      'SELECT COUNT(*)::int AS esperando FROM pg_stat_activity WHERE :pid = ANY(pg_blocking_pids(pid))',
      { replacements: { pid } },
    );
    if (esperando > 0) {
      return;
    }
    await new Promise((resolver) => setTimeout(resolver, 20));
  }
  throw new Error(`Ninguna sesión esperó el bloqueo de la sesión ${pid} en ${ESPERA_MAXIMA_MS} ms`);
}

async function mientrasBloqueaElCurso(curso, cambios, peticion) {
  const transaccion = await sequelize.transaction();
  let pendiente;
  try {
    const pid = await sesionDe(transaccion);
    await modelos.Curso.findByPk(curso.id, {
      transaction: transaccion,
      lock: transaccion.LOCK.UPDATE,
    });
    await cambios(transaccion);
    pendiente = peticion().then((r) => r);
    await esperarBloqueadoPor(pid);
    await transaccion.commit();
  } catch (error) {
    if (!transaccion.finished) {
      await transaccion.rollback();
    }
    await pendiente?.catch(() => {});
    throw error;
  }
  return pendiente;
}

describe('POST /api/cursos/:id/lecciones', () => {
  it('la primera lección de un curso vacío tiene orden 1 y responde LeccionInstructor', async () => {
    const yo = await instructor();
    const curso = await crearCurso(modelos, yo);

    const respuesta = await crear(curso, yo, { ...contenidoValido, titulo: '  Qué es Node  ' });

    expect(respuesta.status).toBe(201);
    expect(Object.keys(respuesta.body).sort()).toEqual(CAMPOS_LECCION_INSTRUCTOR);
    expect(respuesta.body).toMatchObject({
      titulo: 'Qué es Node',
      tipo: 'contenido',
      orden: 1,
      contenido: contenidoValido.contenido,
      videoUrl: contenidoValido.videoUrl,
      notaMinima: null,
      totalPreguntas: 0,
      rendida: false,
    });
    const guardada = await modelos.Leccion.findByPk(respuesta.body.id);
    expect(guardada.cursoId).toBe(curso.id);
    expect(guardada.orden).toBe(1);
  });

  it('en un curso con 2 lecciones la nueva queda tercera', async () => {
    const yo = await instructor();
    const { curso } = await cursoConLecciones(yo, 2);

    const respuesta = await crear(curso, yo, cuestionarioValido);

    expect(respuesta.status).toBe(201);
    expect(respuesta.body).toMatchObject({
      tipo: 'cuestionario',
      orden: 3,
      notaMinima: 70,
      contenido: null,
      videoUrl: null,
    });
  });

  it('10 altas a la vez responden 201 con órdenes 3 a 12, sin repetidos', async () => {
    const yo = await instructor();
    const { curso } = await cursoConLecciones(yo, 2);

    const respuestas = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        crear(curso, yo, { ...contenidoValido, titulo: `Lección ${i + 3}` }),
      ),
    );

    expect(respuestas.map(({ status }) => status)).toEqual(Array(10).fill(201));
    expect(respuestas.map(({ body }) => body.orden).sort((a, b) => a - b)).toEqual([
      3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ]);
    expect((await ordenEnLaBase(curso)).map(({ orden }) => orden)).toEqual(
      Array.from({ length: 12 }, (_, i) => i + 1),
    );
  });

  it('en un curso con 100 lecciones responde 422 LIMITE_DE_LECCIONES y no crea nada', async () => {
    const yo = await instructor();
    const curso = await crearCurso(modelos, yo);
    await modelos.Leccion.bulkCreate(
      Array.from({ length: 100 }, (_, i) => ({
        titulo: `Lección ${i + 1}`,
        tipo: 'contenido',
        contenido: 'Texto',
        orden: i + 1,
        cursoId: curso.id,
      })),
    );

    const respuesta = await crear(curso, yo, contenidoValido);

    expect(respuesta.status).toBe(422);
    expect(respuesta.body).toEqual({
      error: {
        code: 'LIMITE_DE_LECCIONES',
        message: 'Un curso puede tener hasta 100 lecciones',
        details: null,
      },
    });
    expect(await modelos.Leccion.count({ where: { cursoId: curso.id } })).toBe(100);
  });

  it.each([
    ['contenido sin contenido', { tipo: 'contenido', titulo: 'Sin texto' }, ['contenido']],
    ['cuestionario sin notaMinima', { tipo: 'cuestionario', titulo: 'Repaso' }, ['notaMinima']],
    ['cuestionario con contenido', { ...cuestionarioValido, contenido: 'Texto' }, ['contenido']],
    ['cuestionario con videoUrl', { ...cuestionarioValido, videoUrl: null }, ['videoUrl']],
    ['notaMinima fuera de rango', { ...cuestionarioValido, notaMinima: 101 }, ['notaMinima']],
    ['tipo ausente', { titulo: 'Sin tipo', contenido: 'Texto' }, ['tipo']],
    ['tipo "video"', { ...contenidoValido, tipo: 'video' }, ['tipo']],
    ['videoUrl javascript:', { ...contenidoValido, videoUrl: 'javascript:alert(1)' }, ['videoUrl']],
    ['título corto', { ...contenidoValido, titulo: 'ab' }, ['titulo']],
    ['orden en el body', { ...contenidoValido, orden: 1 }, ['orden']],
    ['cursoId en el body', { ...contenidoValido, cursoId: 1 }, ['cursoId']],
  ])('%s responde 400 VALIDACION y no crea nada', async (_caso, body, campos) => {
    const yo = await instructor();
    const curso = await crearCurso(modelos, yo);

    const respuesta = await crear(curso, yo, body);

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.code).toBe('VALIDACION');
    expect(respuesta.body.error.details.map(({ campo }) => campo)).toEqual(campos);
    expect(await modelos.Leccion.count({ where: { cursoId: curso.id } })).toBe(0);
  });

  it.each([
    ['vacía', ''],
    ['null', null],
  ])('videoUrl %s se guarda como null', async (_caso, videoUrl) => {
    const yo = await instructor();
    const curso = await crearCurso(modelos, yo);

    const respuesta = await crear(curso, yo, { ...contenidoValido, videoUrl });

    expect(respuesta.status).toBe(201);
    expect(respuesta.body.videoUrl).toBeNull();
    expect((await modelos.Leccion.findByPk(respuesta.body.id)).videoUrl).toBeNull();
  });

  it('con un inscrito que había terminado, la lección nueva lo deja sin terminar', async () => {
    const yo = await instructor();
    const { curso } = await cursoConLecciones(yo, 1, { estado: 'publicado' });
    const inscripcion = await inscribir(modelos, await crearUsuario(modelos), curso);
    await inscripcion.update({ completado: true });

    const respuesta = await crear(curso, yo, contenidoValido);

    expect(respuesta.status).toBe(201);
    expect(respuesta.body.orden).toBe(2);
    await inscripcion.reload();
    expect(inscripcion.completado).toBe(false);
  });

  it('con un curso ajeno y un body inválido gana el 403', async () => {
    const curso = await crearCurso(modelos, await instructor());

    const respuesta = await crear(curso, await instructor(), {});

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.error.code).toBe('SIN_PERMISO');
  });
});

describe('PUT /api/lecciones/:id', () => {
  it('reemplaza título, contenido y video sin cambiar el orden', async () => {
    const yo = await instructor();
    const { lecciones } = await cursoConLecciones(yo, 2);

    const respuesta = await editar(lecciones[1], yo, {
      tipo: 'contenido',
      titulo: 'Título nuevo',
      contenido: 'Texto nuevo',
    });

    expect(respuesta.status).toBe(200);
    expect(Object.keys(respuesta.body).sort()).toEqual(CAMPOS_LECCION_INSTRUCTOR);
    expect(respuesta.body).toMatchObject({
      id: lecciones[1].id,
      titulo: 'Título nuevo',
      contenido: 'Texto nuevo',
      videoUrl: null,
      orden: 2,
    });
    const guardada = await modelos.Leccion.findByPk(lecciones[1].id);
    expect(guardada.titulo).toBe('Título nuevo');
    expect(guardada.orden).toBe(2);
  });

  it.each([
    ['sin videoUrl', {}],
    ['con videoUrl vacía', { videoUrl: '' }],
  ])('%s borra el video que tenía', async (_caso, video) => {
    const yo = await instructor();
    const curso = await crearCurso(modelos, yo);
    const leccion = await crearLeccion(modelos, curso, { videoUrl: contenidoValido.videoUrl });

    const respuesta = await editar(leccion, yo, {
      tipo: 'contenido',
      titulo: 'Sin video',
      contenido: 'Texto',
      ...video,
    });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.videoUrl).toBeNull();
    expect((await modelos.Leccion.findByPk(leccion.id)).videoUrl).toBeNull();
  });

  it('si el cuestionario se rinde mientras espera el bloqueo, no cambia la nota', async () => {
    const yo = await instructor();
    const curso = await crearCurso(modelos, yo, { estado: 'publicado' });
    const leccion = await crearLeccion(modelos, curso, { tipo: 'cuestionario', notaMinima: 60 });
    const inscripcion = await inscribir(modelos, await crearUsuario(modelos), curso);

    const respuesta = await mientrasBloqueaElCurso(
      curso,
      (transaction) =>
        modelos.Progreso.create(
          { inscripcionId: inscripcion.id, leccionId: leccion.id, intentos: 1, mejorNota: 40 },
          { transaction },
        ),
      () => editar(leccion, yo, { ...cuestionarioValido, notaMinima: 80 }),
    );

    expect(respuesta.status).toBe(422);
    expect(respuesta.body.error.code).toBe('CURSO_CON_AVANCE');
    expect((await modelos.Leccion.findByPk(leccion.id)).notaMinima).toBe(60);
  });

  it('si el curso se borra mientras espera el bloqueo, responde 404 "Lección no encontrada"', async () => {
    const yo = await instructor();
    const { curso, lecciones } = await cursoConLecciones(yo, 1);

    const respuesta = await mientrasBloqueaElCurso(
      curso,
      (transaction) => modelos.Curso.destroy({ where: { id: curso.id }, transaction }),
      () => editar(lecciones[0], yo, contenidoValido),
    );

    expect(respuesta.status).toBe(404);
    expect(respuesta.body.error).toMatchObject({
      code: 'NO_ENCONTRADO',
      message: 'Lección no encontrada',
    });
  });

  it('repetir el mismo PUT deja lo mismo', async () => {
    const yo = await instructor();
    const { lecciones } = await cursoConLecciones(yo, 1);

    const primera = await editar(lecciones[0], yo, contenidoValido);
    const segunda = await editar(lecciones[0], yo, contenidoValido);

    expect(primera.status).toBe(200);
    expect(segunda.status).toBe(200);
    expect(segunda.body).toEqual(primera.body);
  });

  it('cambiar el tipo responde 422 TIPO_NO_EDITABLE y no cambia nada', async () => {
    const yo = await instructor();
    const { lecciones } = await cursoConLecciones(yo, 1);

    const respuesta = await editar(lecciones[0], yo, cuestionarioValido);

    expect(respuesta.status).toBe(422);
    expect(respuesta.body).toEqual({
      error: {
        code: 'TIPO_NO_EDITABLE',
        message: 'El tipo de una lección no se puede cambiar',
        details: null,
      },
    });
    const guardada = await modelos.Leccion.findByPk(lecciones[0].id);
    expect(guardada.tipo).toBe('contenido');
    expect(guardada.titulo).toBe(lecciones[0].titulo);
  });

  it('cambiar notaMinima de un cuestionario ya rendido responde 422 CURSO_CON_AVANCE', async () => {
    const yo = await instructor();
    const curso = await crearCurso(modelos, yo, { estado: 'publicado' });
    const leccion = await crearLeccion(modelos, curso, { tipo: 'cuestionario', notaMinima: 60 });
    await rendirCuestionario(leccion, curso);

    const respuesta = await editar(leccion, yo, { ...cuestionarioValido, notaMinima: 80 });

    expect(respuesta.status).toBe(422);
    expect(respuesta.body).toEqual({
      error: {
        code: 'CURSO_CON_AVANCE',
        message: 'Este cuestionario ya fue rendido: no se puede cambiar su nota mínima',
        details: null,
      },
    });
    const guardada = await modelos.Leccion.findByPk(leccion.id);
    expect(guardada.notaMinima).toBe(60);
    expect(guardada.titulo).toBe(leccion.titulo);
  });

  it('el título de un cuestionario rendido sí se puede cambiar si la nota queda igual', async () => {
    const yo = await instructor();
    const curso = await crearCurso(modelos, yo, { estado: 'publicado' });
    const leccion = await crearLeccion(modelos, curso, { tipo: 'cuestionario', notaMinima: 60 });
    await rendirCuestionario(leccion, curso);

    const respuesta = await editar(leccion, yo, {
      tipo: 'cuestionario',
      titulo: 'Repaso corregido',
      notaMinima: 60,
    });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toMatchObject({
      titulo: 'Repaso corregido',
      notaMinima: 60,
      rendida: true,
    });
  });

  it('la notaMinima de un cuestionario sin rendir se puede cambiar', async () => {
    const yo = await instructor();
    const curso = await crearCurso(modelos, yo);
    const leccion = await crearLeccion(modelos, curso, { tipo: 'cuestionario', notaMinima: 60 });

    const respuesta = await editar(leccion, yo, { ...cuestionarioValido, notaMinima: 80 });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toMatchObject({ notaMinima: 80, rendida: false });
    expect((await modelos.Leccion.findByPk(leccion.id)).notaMinima).toBe(80);
  });

  it('con inscritos los textos se siguen editando', async () => {
    const yo = await instructor();
    const { curso, lecciones } = await cursoConLecciones(yo, 1, { estado: 'publicado' });
    await inscribir(modelos, await crearUsuario(modelos), curso);

    const respuesta = await editar(lecciones[0], yo, { ...contenidoValido, titulo: 'Con alumnos' });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.titulo).toBe('Con alumnos');
  });

  it('un body inválido responde 400 y no cambia nada', async () => {
    const yo = await instructor();
    const { lecciones } = await cursoConLecciones(yo, 1);

    const respuesta = await editar(lecciones[0], yo, { ...contenidoValido, orden: 5 });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.details.map(({ campo }) => campo)).toEqual(['orden']);
    expect((await modelos.Leccion.findByPk(lecciones[0].id)).orden).toBe(1);
  });

  it('con una lección ajena y un body inválido gana el 403', async () => {
    const { lecciones } = await cursoConLecciones(await instructor(), 1);

    const respuesta = await editar(lecciones[0], await instructor(), {});

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.error.code).toBe('SIN_PERMISO');
  });
});

describe('DELETE /api/lecciones/:id', () => {
  it('borrar la 2 de 4 responde 204 y las demás quedan 1, 2, 3 en el orden de antes', async () => {
    const yo = await instructor();
    const { curso, lecciones } = await cursoConLecciones(yo, 4);
    const [a, b, c, d] = lecciones;

    const respuesta = await borrar(b, yo);

    expect(respuesta.status).toBe(204);
    expect(respuesta.text).toBe('');
    expect(await ordenEnLaBase(curso)).toEqual([
      { id: a.id, orden: 1 },
      { id: c.id, orden: 2 },
      { id: d.id, orden: 3 },
    ]);
  });

  it('borrar dos veces responde 404 "Lección no encontrada" la segunda', async () => {
    const yo = await instructor();
    const { lecciones } = await cursoConLecciones(yo, 2);

    const primera = await borrar(lecciones[0], yo);
    const segunda = await borrar(lecciones[0], yo);

    expect(primera.status).toBe(204);
    expect(segunda.status).toBe(404);
    expect(segunda.body.error).toMatchObject({
      code: 'NO_ENCONTRADO',
      message: 'Lección no encontrada',
    });
  });

  it('con inscritos responde 422 CURSO_CON_AVANCE y no cambia nada', async () => {
    const yo = await instructor();
    const { curso } = await cursoConLecciones(yo, 2, { estado: 'publicado' });
    await inscribir(modelos, await crearUsuario(modelos), curso);
    const antes = await ordenEnLaBase(curso);

    const respuesta = await borrar({ id: antes[0].id }, yo);

    expect(respuesta.status).toBe(422);
    expect(respuesta.body).toEqual({
      error: {
        code: 'CURSO_CON_AVANCE',
        message:
          'El curso tiene estudiantes inscritos: no se pueden eliminar ni reordenar lecciones',
        details: null,
      },
    });
    expect(await ordenEnLaBase(curso)).toEqual(antes);
  });

  it.each(['publicado', 'archivado'])(
    'la única lección de un curso %s responde 422 CURSO_SIN_LECCIONES',
    async (estado) => {
      const yo = await instructor();
      const { curso, lecciones } = await cursoConLecciones(yo, 1, { estado });

      const respuesta = await borrar(lecciones[0], yo);

      expect(respuesta.status).toBe(422);
      expect(respuesta.body.error.code).toBe('CURSO_SIN_LECCIONES');
      expect(await modelos.Leccion.count({ where: { cursoId: curso.id } })).toBe(1);
    },
  );

  it('la única lección de un curso publicado con inscritos responde CURSO_CON_AVANCE', async () => {
    const yo = await instructor();
    const { curso, lecciones } = await cursoConLecciones(yo, 1, { estado: 'publicado' });
    await inscribir(modelos, await crearUsuario(modelos), curso);

    const respuesta = await borrar(lecciones[0], yo);

    expect(respuesta.status).toBe(422);
    expect(respuesta.body.error.code).toBe('CURSO_CON_AVANCE');
  });

  it('la única lección de un curso en borrador se puede borrar', async () => {
    const yo = await instructor();
    const { curso, lecciones } = await cursoConLecciones(yo, 1);

    const respuesta = await borrar(lecciones[0], yo);

    expect(respuesta.status).toBe(204);
    expect(await modelos.Leccion.count({ where: { cursoId: curso.id } })).toBe(0);
  });

  it('si la lección se borra mientras espera el bloqueo, responde 404 sin tocar el orden', async () => {
    const yo = await instructor();
    const { curso, lecciones } = await cursoConLecciones(yo, 3);
    const [a, b, c] = lecciones;

    const respuesta = await mientrasBloqueaElCurso(
      curso,
      async (transaction) => {
        await modelos.Leccion.destroy({ where: { id: a.id }, transaction });
        await modelos.Leccion.update(
          { orden: sequelize.literal('orden - 1') },
          { where: { cursoId: curso.id }, transaction },
        );
      },
      () => borrar(a, yo),
    );

    expect(respuesta.status).toBe(404);
    expect(respuesta.body.error.message).toBe('Lección no encontrada');
    expect(await ordenEnLaBase(curso)).toEqual([
      { id: b.id, orden: 1 },
      { id: c.id, orden: 2 },
    ]);
  });

  it('dos borrados a la vez de la misma lección: uno responde 204 y el otro 404', async () => {
    const yo = await instructor();
    const { curso, lecciones } = await cursoConLecciones(yo, 3);

    const respuestas = await Promise.all([borrar(lecciones[0], yo), borrar(lecciones[0], yo)]);

    expect(respuestas.map(({ status }) => status).sort()).toEqual([204, 404]);
    expect((await ordenEnLaBase(curso)).map(({ orden }) => orden)).toEqual([1, 2]);
  });

  it('si el orden cambió después de cargar la lección, cierra el hueco con el orden releído', async () => {
    const yo = await instructor();
    const { curso, lecciones } = await cursoConLecciones(yo, 3);
    const [a, b, c] = lecciones;
    const reorden = await sequelize.transaction();

    let pendiente;
    try {
      const pid = await sesionDe(reorden);
      await modelos.Curso.findByPk(curso.id, { transaction: reorden, lock: reorden.LOCK.UPDATE });
      await sequelize.query('SET CONSTRAINTS lecciones_curso_orden_unico DEFERRED', {
        transaction: reorden,
      });
      for (const [leccion, orden] of [
        [c, 1],
        [a, 2],
        [b, 3],
      ]) {
        await modelos.Leccion.update(
          { orden },
          { where: { id: leccion.id }, transaction: reorden },
        );
      }

      pendiente = borrar(c, yo).then((r) => r);
      await esperarBloqueadoPor(pid);
      await reorden.commit();
    } catch (error) {
      if (!reorden.finished) {
        await reorden.rollback();
      }
      await pendiente?.catch(() => {});
      throw error;
    }
    const respuesta = await pendiente;

    expect(respuesta.status).toBe(204);
    expect(await ordenEnLaBase(curso)).toEqual([
      { id: a.id, orden: 1 },
      { id: b.id, orden: 2 },
    ]);
  });
});
