import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { crearAppConBase } from './app-de-prueba.js';
import { crearCurso, crearLeccion, crearPregunta, inscribir } from './ayudantes/cursos.js';
import { cabeceraDe, crearUsuario } from './ayudantes/sesion.js';

const { app, config, modelos, cerrar } = crearAppConBase();
const { sequelize } = modelos.Curso;

afterAll(async () => {
  await cerrar();
});

async function instructor() {
  return crearUsuario(modelos, { rol: 'instructor' });
}

function cambiarEstado(curso, usuario, body) {
  return request(app)
    .patch(`/api/cursos/${curso.id}/estado`)
    .set(cabeceraDe(usuario, config))
    .send(body);
}

function borrar(curso, usuario) {
  return request(app).delete(`/api/cursos/${curso.id}`).set(cabeceraDe(usuario, config));
}

async function estadoEnLaBase(curso) {
  const fila = await modelos.Curso.findByPk(curso.id);
  return fila?.estado;
}

async function cursoListoParaPublicar(yo, datos = {}) {
  const curso = await crearCurso(modelos, yo, datos);
  await crearLeccion(modelos, curso, { orden: 1 });
  const cuestionario = await crearLeccion(modelos, curso, { orden: 2, tipo: 'cuestionario' });
  await crearPregunta(modelos, cuestionario);
  return curso;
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

describe('PATCH /api/cursos/:id/estado — publicar', () => {
  it('sin lecciones responde 422 CURSO_SIN_LECCIONES y sigue en borrador', async () => {
    const yo = await instructor();
    const curso = await crearCurso(modelos, yo);

    const respuesta = await cambiarEstado(curso, yo, { estado: 'publicado' });

    expect(respuesta.status).toBe(422);
    expect(respuesta.body).toEqual({
      error: {
        code: 'CURSO_SIN_LECCIONES',
        message: 'El curso necesita al menos una lección',
        details: null,
      },
    });
    expect(await estadoEnLaBase(curso)).toBe('borrador');
  });

  it('con un cuestionario sin preguntas responde 422 y nombra el primero en orden', async () => {
    const yo = await instructor();
    const curso = await crearCurso(modelos, yo);
    await crearLeccion(modelos, curso, { orden: 3, tipo: 'cuestionario', titulo: 'Repaso final' });
    await crearLeccion(modelos, curso, { orden: 1 });
    await crearLeccion(modelos, curso, { orden: 2, tipo: 'cuestionario', titulo: 'Primer repaso' });
    await sequelize.query('ANALYZE lecciones');

    const respuesta = await cambiarEstado(curso, yo, { estado: 'publicado' });

    expect(respuesta.status).toBe(422);
    expect(respuesta.body).toEqual({
      error: {
        code: 'CUESTIONARIO_SIN_PREGUNTAS',
        message: 'La lección «Primer repaso» no tiene preguntas',
        details: null,
      },
    });
    expect(await estadoEnLaBase(curso)).toBe('borrador');
  });

  it('con lecciones y cuestionarios completos responde 200 publicado con sus totales', async () => {
    const yo = await instructor();
    const curso = await cursoListoParaPublicar(yo);

    const respuesta = await cambiarEstado(curso, yo, { estado: 'publicado' });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toMatchObject({
      id: curso.id,
      estado: 'publicado',
      totalLecciones: 2,
      totalInscritos: 0,
    });
    expect(respuesta.body).not.toHaveProperty('instructorId');
    expect(await estadoEnLaBase(curso)).toBe('publicado');
  });

  it('volver a publicar un archivado también exige cuestionarios con preguntas', async () => {
    const yo = await instructor();
    const curso = await cursoListoParaPublicar(yo, { estado: 'archivado' });
    await crearLeccion(modelos, curso, { orden: 3, tipo: 'cuestionario', titulo: 'Nuevo' });

    const respuesta = await cambiarEstado(curso, yo, { estado: 'publicado' });

    expect(respuesta.status).toBe(422);
    expect(respuesta.body.error.code).toBe('CUESTIONARIO_SIN_PREGUNTAS');
    expect(await estadoEnLaBase(curso)).toBe('archivado');
  });

  it('si la única lección se borra mientras tanto, responde 422 y no publica un curso vacío', async () => {
    const yo = await instructor();
    const curso = await crearCurso(modelos, yo);
    const leccion = await crearLeccion(modelos, curso, { orden: 1 });
    const borrado = await sequelize.transaction();

    let pendiente;
    try {
      const pid = await sesionDe(borrado);
      await modelos.Curso.findByPk(curso.id, {
        transaction: borrado,
        lock: borrado.LOCK.UPDATE,
      });
      await leccion.destroy({ transaction: borrado });

      pendiente = cambiarEstado(curso, yo, { estado: 'publicado' }).then((r) => r);
      await esperarBloqueadoPor(pid);
      await borrado.commit();
    } catch (error) {
      if (!borrado.finished) {
        await borrado.rollback();
      }
      await pendiente?.catch(() => {});
      throw error;
    }
    const respuesta = await pendiente;

    expect(respuesta.status).toBe(422);
    expect(respuesta.body.error.code).toBe('CURSO_SIN_LECCIONES');
    expect(await estadoEnLaBase(curso)).toBe('borrador');
  });
});

describe('PATCH /api/cursos/:id/estado — transiciones', () => {
  it('de borrador a archivado responde 422 TRANSICION_INVALIDA', async () => {
    const yo = await instructor();
    const curso = await cursoListoParaPublicar(yo);

    const respuesta = await cambiarEstado(curso, yo, { estado: 'archivado' });

    expect(respuesta.status).toBe(422);
    expect(respuesta.body).toEqual({
      error: {
        code: 'TRANSICION_INVALIDA',
        message: 'No se puede pasar de borrador a archivado',
        details: null,
      },
    });
    expect(await estadoEnLaBase(curso)).toBe('borrador');
  });

  it('la transición inválida gana a la falta de lecciones', async () => {
    const yo = await instructor();
    const curso = await crearCurso(modelos, yo);

    const respuesta = await cambiarEstado(curso, yo, { estado: 'archivado' });

    expect(respuesta.status).toBe(422);
    expect(respuesta.body.error.code).toBe('TRANSICION_INVALIDA');
  });

  it('publicado → archivado → publicado responde 200 en cada paso', async () => {
    const yo = await instructor();
    const curso = await cursoListoParaPublicar(yo);

    for (const estado of ['publicado', 'archivado', 'publicado']) {
      const respuesta = await cambiarEstado(curso, yo, { estado });

      expect(respuesta.status, estado).toBe(200);
      expect(respuesta.body.estado).toBe(estado);
      expect(await estadoEnLaBase(curso)).toBe(estado);
    }
  });

  it.each(['publicado', 'archivado'])(
    'pedir el estado que ya tiene (%s) responde 200 sin cambios',
    async (estado) => {
      const yo = await instructor();
      const curso = await cursoListoParaPublicar(yo, { estado });

      const respuesta = await cambiarEstado(curso, yo, { estado });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.estado).toBe(estado);
      expect(await estadoEnLaBase(curso)).toBe(estado);
    },
  );

  it('archivar no toca las inscripciones', async () => {
    const yo = await instructor();
    const curso = await cursoListoParaPublicar(yo, { estado: 'publicado' });
    await inscribir(modelos, await crearUsuario(modelos), curso);

    const respuesta = await cambiarEstado(curso, yo, { estado: 'archivado' });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.totalInscritos).toBe(1);
    expect(await modelos.Inscripcion.count({ where: { cursoId: curso.id } })).toBe(1);
  });

  it.each([
    ['borrador', { estado: 'borrador' }, ['estado']],
    ['un estado que no existe', { estado: 'oculto' }, ['estado']],
    ['sin estado', {}, ['estado']],
    ['un campo de más', { estado: 'publicado', titulo: 'Otro' }, ['titulo']],
  ])('%s responde 400 VALIDACION y no cambia nada', async (_caso, body, campos) => {
    const yo = await instructor();
    const curso = await cursoListoParaPublicar(yo);

    const respuesta = await cambiarEstado(curso, yo, body);

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.code).toBe('VALIDACION');
    expect(respuesta.body.error.details.map(({ campo }) => campo)).toEqual(campos);
    expect(await estadoEnLaBase(curso)).toBe('borrador');
  });

  it('con un curso ajeno y un body inválido gana el 403', async () => {
    const duenio = await instructor();
    const ajeno = await instructor();
    const curso = await crearCurso(modelos, duenio);

    const respuesta = await cambiarEstado(curso, ajeno, { estado: 'borrador' });

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.error.code).toBe('SIN_PERMISO');
  });
});

describe('DELETE /api/cursos/:id', () => {
  it('sin inscritos responde 204 y borra el curso con sus lecciones y preguntas', async () => {
    const yo = await instructor();
    const curso = await cursoListoParaPublicar(yo, { estado: 'publicado' });

    const respuesta = await borrar(curso, yo);

    expect(respuesta.status).toBe(204);
    expect(respuesta.text).toBe('');
    expect(await modelos.Curso.findByPk(curso.id)).toBeNull();
    expect(await modelos.Leccion.count({ where: { cursoId: curso.id } })).toBe(0);
    expect(await modelos.Pregunta.count()).toBe(0);
  });

  it('borrar dos veces responde 404 la segunda', async () => {
    const yo = await instructor();
    const curso = await crearCurso(modelos, yo);

    const primera = await borrar(curso, yo);
    const segunda = await borrar(curso, yo);

    expect(primera.status).toBe(204);
    expect(segunda.status).toBe(404);
    expect(segunda.body.error.code).toBe('NO_ENCONTRADO');
  });

  it('dos borrados a la vez: uno responde 204 y el otro 404', async () => {
    const yo = await instructor();
    const curso = await cursoListoParaPublicar(yo);

    const respuestas = await Promise.all([borrar(curso, yo), borrar(curso, yo)]);

    expect(respuestas.map(({ status }) => status).sort()).toEqual([204, 404]);
  });

  it('con un inscrito sin progreso responde 422 CURSO_CON_INSCRITOS y el curso queda intacto', async () => {
    const yo = await instructor();
    const curso = await cursoListoParaPublicar(yo, { estado: 'publicado' });
    await inscribir(modelos, await crearUsuario(modelos), curso);

    const respuesta = await borrar(curso, yo);

    expect(respuesta.status).toBe(422);
    expect(respuesta.body).toEqual({
      error: {
        code: 'CURSO_CON_INSCRITOS',
        message: 'El curso tiene estudiantes inscritos: no se puede eliminar; puedes archivarlo',
        details: null,
      },
    });
    expect(await modelos.Curso.findByPk(curso.id)).not.toBeNull();
    expect(await modelos.Leccion.count({ where: { cursoId: curso.id } })).toBe(2);
    expect(await modelos.Inscripcion.count({ where: { cursoId: curso.id } })).toBe(1);
  });

  it('con un inscrito con progreso responde 422 CURSO_CON_INSCRITOS y no se pierde el progreso', async () => {
    const yo = await instructor();
    const curso = await cursoListoParaPublicar(yo, { estado: 'publicado' });
    const [primera] = await modelos.Leccion.findAll({ where: { cursoId: curso.id, orden: 1 } });
    const inscripcion = await inscribir(modelos, await crearUsuario(modelos), curso);
    await modelos.Progreso.create({
      inscripcionId: inscripcion.id,
      leccionId: primera.id,
      completada: true,
    });

    const respuesta = await borrar(curso, yo);

    expect(respuesta.status).toBe(422);
    expect(respuesta.body.error.code).toBe('CURSO_CON_INSCRITOS');
    expect(await modelos.Curso.findByPk(curso.id)).not.toBeNull();
    expect(await modelos.Leccion.count({ where: { cursoId: curso.id } })).toBe(2);
    expect(await modelos.Inscripcion.count({ where: { cursoId: curso.id } })).toBe(1);
    expect(await modelos.Progreso.count({ where: { inscripcionId: inscripcion.id } })).toBe(1);
  });
});
