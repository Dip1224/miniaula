import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { crearAppConBase } from './app-de-prueba.js';
import { crearCurso, crearLeccion, crearPregunta, inscribir } from './ayudantes/cursos.js';
import { cabeceraDe, crearUsuario } from './ayudantes/sesion.js';

const { app, config, modelos, cerrar } = crearAppConBase();

afterAll(async () => {
  await cerrar();
});

const CAMPOS_CURSO_INSTRUCTOR = [
  'categoria',
  'creadoEn',
  'descripcion',
  'estado',
  'id',
  'nivel',
  'titulo',
  'totalInscritos',
  'totalLecciones',
];

const cursoValido = {
  titulo: 'Node desde cero',
  descripcion: 'Un curso corto',
  categoria: 'programacion',
  nivel: 'basico',
};

async function instructor() {
  return crearUsuario(modelos, { rol: 'instructor' });
}

async function fijarCreadoEn(curso, iso) {
  await modelos.Curso.sequelize.query('UPDATE cursos SET creado_en = :iso WHERE id = :id', {
    replacements: { iso, id: curso.id },
  });
}

describe('POST /api/cursos', () => {
  it('crea el curso en borrador, con el dueño del token y sin instructorId en la respuesta', async () => {
    const yo = await instructor();

    const respuesta = await request(app)
      .post('/api/cursos')
      .set(cabeceraDe(yo, config))
      .send({ ...cursoValido, titulo: '  Node desde cero  ' });

    expect(respuesta.status).toBe(201);
    expect(Object.keys(respuesta.body).sort()).toEqual(CAMPOS_CURSO_INSTRUCTOR);
    expect(respuesta.body).toMatchObject({
      titulo: 'Node desde cero',
      descripcion: 'Un curso corto',
      categoria: 'programacion',
      nivel: 'basico',
      estado: 'borrador',
      totalLecciones: 0,
      totalInscritos: 0,
    });
    const guardado = await modelos.Curso.findByPk(respuesta.body.id);
    expect(guardado.instructorId).toBe(yo.id);
    expect(guardado.estado).toBe('borrador');
  });

  it('estado e instructorId en el body responden 400 y no crean nada', async () => {
    const yo = await instructor();
    const otro = await instructor();

    const respuesta = await request(app)
      .post('/api/cursos')
      .set(cabeceraDe(yo, config))
      .send({ ...cursoValido, estado: 'publicado', instructorId: otro.id });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.code).toBe('VALIDACION');
    expect(respuesta.body.error.details.map((detalle) => detalle.campo).sort()).toEqual([
      'estado',
      'instructorId',
    ]);
    expect(await modelos.Curso.count()).toBe(0);
  });

  it.each([
    ['descripcion ausente', {}],
    ['descripcion null', { descripcion: null }],
    ['descripcion vacía', { descripcion: '   ' }],
  ])('%s se guarda como null', async (_caso, cambio) => {
    const yo = await instructor();
    const sinDescripcion = { titulo: 'Node', categoria: 'otros', nivel: 'basico' };

    const respuesta = await request(app)
      .post('/api/cursos')
      .set(cabeceraDe(yo, config))
      .send({ ...sinDescripcion, ...cambio });

    expect(respuesta.status).toBe(201);
    expect(respuesta.body.descripcion).toBeNull();
  });

  it.each([
    ['titulo corto', { titulo: 'ab' }, 'titulo'],
    ['titulo largo', { titulo: 'x'.repeat(121) }, 'titulo'],
    ['descripcion larga', { descripcion: 'x'.repeat(2001) }, 'descripcion'],
    ['categoria fuera de la lista', { categoria: 'cocina' }, 'categoria'],
    ['nivel fuera de la lista', { nivel: 'experto' }, 'nivel'],
  ])('%s responde 400 con su campo', async (_caso, cambio, campo) => {
    const yo = await instructor();

    const respuesta = await request(app)
      .post('/api/cursos')
      .set(cabeceraDe(yo, config))
      .send({ ...cursoValido, ...cambio });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.details.map((detalle) => detalle.campo)).toEqual([campo]);
  });
});

describe('PUT /api/cursos/:id', () => {
  it('reemplaza los 4 campos y responde con los totales', async () => {
    const yo = await instructor();
    const curso = await crearCurso(modelos, yo, { descripcion: 'Vieja', estado: 'publicado' });
    await crearLeccion(modelos, curso);

    const respuesta = await request(app)
      .put(`/api/cursos/${curso.id}`)
      .set(cabeceraDe(yo, config))
      .send({ titulo: 'Diseño web', descripcion: '', categoria: 'diseno', nivel: 'avanzado' });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toMatchObject({
      id: curso.id,
      titulo: 'Diseño web',
      descripcion: null,
      categoria: 'diseno',
      nivel: 'avanzado',
      estado: 'publicado',
      totalLecciones: 1,
      totalInscritos: 0,
    });
    const guardado = await modelos.Curso.findByPk(curso.id);
    expect(guardado.titulo).toBe('Diseño web');
    expect(guardado.estado).toBe('publicado');
  });

  it('el curso de otro instructor responde 403 y no cambia', async () => {
    const duenio = await instructor();
    const ajeno = await instructor();
    const curso = await crearCurso(modelos, duenio, { titulo: 'Original' });

    const respuesta = await request(app)
      .put(`/api/cursos/${curso.id}`)
      .set(cabeceraDe(ajeno, config))
      .send({ ...cursoValido, titulo: 'Robado' });

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.error.code).toBe('SIN_PERMISO');
    expect((await modelos.Curso.findByPk(curso.id)).titulo).toBe('Original');
  });

  it('con un curso ajeno y un body inválido gana el 403', async () => {
    const duenio = await instructor();
    const ajeno = await instructor();
    const curso = await crearCurso(modelos, duenio);

    const respuesta = await request(app)
      .put(`/api/cursos/${curso.id}`)
      .set(cabeceraDe(ajeno, config))
      .send({ titulo: 'x' });

    expect(respuesta.status).toBe(403);
  });

  it('estado en el body responde 400 y no cambia el estado', async () => {
    const yo = await instructor();
    const curso = await crearCurso(modelos, yo);

    const respuesta = await request(app)
      .put(`/api/cursos/${curso.id}`)
      .set(cabeceraDe(yo, config))
      .send({ ...cursoValido, estado: 'publicado' });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.details).toEqual([
      { campo: 'estado', mensaje: 'Campo no permitido' },
    ]);
    expect((await modelos.Curso.findByPk(curso.id)).estado).toBe('borrador');
  });
});

describe('GET /api/instructor/cursos', () => {
  it('lista solo los cursos propios, del más nuevo al más viejo, con sus totales', async () => {
    const yo = await instructor();
    const otro = await instructor();
    const estudiante = await crearUsuario(modelos);
    const viejo = await crearCurso(modelos, yo);
    const medio = await crearCurso(modelos, yo);
    const nuevo = await crearCurso(modelos, yo);
    await crearCurso(modelos, otro);
    await fijarCreadoEn(viejo, '2026-11-01T10:00:00Z');
    await fijarCreadoEn(medio, '2026-11-02T10:00:00Z');
    await fijarCreadoEn(nuevo, '2026-11-03T10:00:00Z');
    await crearLeccion(modelos, medio, { orden: 1 });
    await crearLeccion(modelos, medio, { orden: 2 });
    await inscribir(modelos, estudiante, medio);

    const respuesta = await request(app).get('/api/instructor/cursos').set(cabeceraDe(yo, config));

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.data.map((curso) => curso.id)).toEqual([nuevo.id, medio.id, viejo.id]);
    expect(respuesta.body.meta).toEqual({ page: 1, limit: 10, total: 3, totalPages: 1 });
    expect(Object.keys(respuesta.body.data[0]).sort()).toEqual(CAMPOS_CURSO_INSTRUCTOR);
    const totales = respuesta.body.data.map(({ totalLecciones, totalInscritos }) => [
      totalLecciones,
      totalInscritos,
    ]);
    expect(totales).toEqual([
      [0, 0],
      [2, 1],
      [0, 0],
    ]);
  });

  it('el creado_en manda sobre el id al ordenar', async () => {
    const yo = await instructor();
    const primero = await crearCurso(modelos, yo);
    const segundo = await crearCurso(modelos, yo);
    await fijarCreadoEn(primero, '2026-11-05T10:00:00Z');
    await fijarCreadoEn(segundo, '2026-11-04T10:00:00Z');

    const respuesta = await request(app).get('/api/instructor/cursos').set(cabeceraDe(yo, config));

    expect(respuesta.body.data.map((curso) => curso.id)).toEqual([primero.id, segundo.id]);
  });

  it('pagina con el total de los propios', async () => {
    const yo = await instructor();
    for (let i = 0; i < 3; i += 1) {
      await crearCurso(modelos, yo);
    }

    const respuesta = await request(app)
      .get('/api/instructor/cursos?page=2&limit=2')
      .set(cabeceraDe(yo, config));

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.data).toHaveLength(1);
    expect(respuesta.body.meta).toEqual({ page: 2, limit: 2, total: 3, totalPages: 2 });
  });

  it('?estado=publicado filtra y el total cuenta solo esos', async () => {
    const yo = await instructor();
    const publicado = await crearCurso(modelos, yo, { estado: 'publicado' });
    await crearCurso(modelos, yo);
    await crearCurso(modelos, yo, { estado: 'archivado' });

    const respuesta = await request(app)
      .get('/api/instructor/cursos?estado=publicado')
      .set(cabeceraDe(yo, config));

    expect(respuesta.body.data.map((curso) => curso.id)).toEqual([publicado.id]);
    expect(respuesta.body.meta.total).toBe(1);
  });

  it.each(['estado=borrado', 'limit=51', 'page=0'])('?%s responde 400', async (query) => {
    const yo = await instructor();

    const respuesta = await request(app)
      .get(`/api/instructor/cursos?${query}`)
      .set(cabeceraDe(yo, config));

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.code).toBe('VALIDACION');
  });
});

describe('GET /api/instructor/cursos/:id', () => {
  it('trae las lecciones ordenadas aunque se hayan insertado desordenadas', async () => {
    const yo = await instructor();
    const estudiante = await crearUsuario(modelos);
    const curso = await crearCurso(modelos, yo);
    const tercera = await crearLeccion(modelos, curso, { orden: 3, tipo: 'cuestionario' });
    const primera = await crearLeccion(modelos, curso, { orden: 1 });
    const segunda = await crearLeccion(modelos, curso, { orden: 2, tipo: 'cuestionario' });
    await crearPregunta(modelos, tercera);
    await crearPregunta(modelos, tercera);
    await crearPregunta(modelos, segunda);
    const inscripcion = await inscribir(modelos, estudiante, curso);
    await modelos.Progreso.create({
      inscripcionId: inscripcion.id,
      leccionId: tercera.id,
      intentos: 1,
      mejorNota: 40,
    });
    await modelos.Progreso.create({ inscripcionId: inscripcion.id, leccionId: segunda.id });
    await modelos.Leccion.sequelize.query('ANALYZE lecciones');

    const respuesta = await request(app)
      .get(`/api/instructor/cursos/${curso.id}`)
      .set(cabeceraDe(yo, config));

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toMatchObject({ id: curso.id, totalLecciones: 3, totalInscritos: 1 });
    expect(Object.keys(respuesta.body).sort()).toEqual(
      [...CAMPOS_CURSO_INSTRUCTOR, 'lecciones'].sort(),
    );
    expect(respuesta.body.lecciones.map((leccion) => leccion.id)).toEqual([
      primera.id,
      segunda.id,
      tercera.id,
    ]);
    expect(
      respuesta.body.lecciones.map(({ orden, totalPreguntas, rendida }) => ({
        orden,
        totalPreguntas,
        rendida,
      })),
    ).toEqual([
      { orden: 1, totalPreguntas: 0, rendida: false },
      { orden: 2, totalPreguntas: 1, rendida: false },
      { orden: 3, totalPreguntas: 2, rendida: true },
    ]);
    expect(JSON.stringify(respuesta.body)).not.toContain('indiceCorrecto');
  });

  it('un curso sin lecciones trae la lista vacía', async () => {
    const yo = await instructor();
    const curso = await crearCurso(modelos, yo);

    const respuesta = await request(app)
      .get(`/api/instructor/cursos/${curso.id}`)
      .set(cabeceraDe(yo, config));

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.lecciones).toEqual([]);
  });
});
