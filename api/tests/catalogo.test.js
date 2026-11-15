import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { crearAppConBase } from './app-de-prueba.js';
import { crearCurso, crearLeccion, crearPregunta, inscribir } from './ayudantes/cursos.js';
import { crearUsuario } from './ayudantes/sesion.js';

const { app, modelos, cerrar } = crearAppConBase();

afterAll(async () => {
  await cerrar();
});

const CAMPOS_CATALOGO = [
  'categoria',
  'creadoEn',
  'descripcion',
  'estado',
  'id',
  'nivel',
  'titulo',
  'totalLecciones',
];

async function publicado(datos = {}) {
  const instructor = await crearUsuario(modelos, { rol: 'instructor' });
  return crearCurso(modelos, instructor, { estado: 'publicado', ...datos });
}

async function fijarCreadoEn(curso, iso) {
  await modelos.Curso.sequelize.query('UPDATE cursos SET creado_en = :iso WHERE id = :id', {
    replacements: { iso, id: curso.id },
  });
}

describe('GET /api/cursos', () => {
  it('es público y devuelve solo los publicados, sin borradores ni archivados (RN-05)', async () => {
    const visible = await publicado();
    await publicado({ estado: 'borrador' });
    await publicado({ estado: 'archivado' });

    const respuesta = await request(app).get('/api/cursos');

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.data.map((curso) => curso.id)).toEqual([visible.id]);
    expect(respuesta.body.meta).toEqual({ page: 1, limit: 10, total: 1, totalPages: 1 });
  });

  it('cada curso trae solo los campos del catálogo, con totalLecciones entero', async () => {
    const curso = await publicado({ descripcion: 'Un curso corto' });
    await crearLeccion(modelos, curso, { orden: 1 });
    await crearLeccion(modelos, curso, { orden: 2 });

    const { body } = await request(app).get('/api/cursos');

    expect(Object.keys(body.data[0]).sort()).toEqual(CAMPOS_CATALOGO);
    expect(body.data[0]).toMatchObject({
      id: curso.id,
      titulo: curso.titulo,
      descripcion: 'Un curso corto',
      categoria: 'programacion',
      nivel: 'basico',
      totalLecciones: 2,
    });
    expect(body.data[0].creadoEn).toMatch(/^\d{4}-\d{2}-\d{2}T.*Z$/);
  });

  it('un curso sin lecciones muestra totalLecciones 0, no null', async () => {
    await publicado();

    const { body } = await request(app).get('/api/cursos');

    expect(body.data[0].totalLecciones).toBe(0);
  });

  it('ordena del más nuevo al más viejo', async () => {
    const viejo = await publicado();
    const nuevo = await publicado();
    await fijarCreadoEn(viejo, '2026-01-01T00:00:00.000Z');
    await fijarCreadoEn(nuevo, '2026-06-01T00:00:00.000Z');

    const { body } = await request(app).get('/api/cursos');

    expect(body.data.map((curso) => curso.id)).toEqual([nuevo.id, viejo.id]);
  });

  it('filtra por categoría', async () => {
    const idiomas = await publicado({ categoria: 'idiomas' });
    await publicado({ categoria: 'diseno' });

    const { body } = await request(app).get('/api/cursos').query({ categoria: 'idiomas' });

    expect(body.data.map((curso) => curso.id)).toEqual([idiomas.id]);
    expect(body.meta.total).toBe(1);
  });

  it('busca q solo en el título, sin distinguir mayúsculas', async () => {
    const porTitulo = await publicado({ titulo: 'Introducción a NODE' });
    await publicado({ titulo: 'Backend', descripcion: 'Aprende node hoy' });

    const { body } = await request(app).get('/api/cursos').query({ q: 'node' });

    expect(body.data.map((curso) => curso.id)).toEqual([porTitulo.id]);
  });

  it('los comodines de LIKE en q se buscan como texto literal', async () => {
    const conPorcentaje = await publicado({ titulo: 'Gana el 100% del curso' });
    await publicado({ titulo: 'Otro curso' });

    const porcentaje = await request(app).get('/api/cursos').query({ q: '%' });
    const guion = await request(app).get('/api/cursos').query({ q: '_' });

    expect(porcentaje.body.data.map((curso) => curso.id)).toEqual([conPorcentaje.id]);
    expect(guion.body.data).toEqual([]);
  });

  it('q vacío o de espacios no filtra', async () => {
    await publicado();
    await publicado();

    const { body } = await request(app).get('/api/cursos').query({ q: '   ' });

    expect(body.meta.total).toBe(2);
  });

  it('combina categoría y q', async () => {
    const buscado = await publicado({ titulo: 'Inglés básico', categoria: 'idiomas' });
    await publicado({ titulo: 'Inglés para negocios', categoria: 'negocios' });
    await publicado({ titulo: 'Francés', categoria: 'idiomas' });

    const { body } = await request(app)
      .get('/api/cursos')
      .query({ categoria: 'idiomas', q: 'inglés' });

    expect(body.data.map((curso) => curso.id)).toEqual([buscado.id]);
  });

  it('pagina con page y limit, y el total cuenta solo los que pasan el filtro', async () => {
    for (let i = 0; i < 5; i += 1) {
      const curso = await publicado();
      await fijarCreadoEn(curso, `2026-01-0${i + 1}T00:00:00.000Z`);
    }
    await publicado({ estado: 'borrador' });

    const segunda = await request(app).get('/api/cursos').query({ page: 2, limit: 2 });
    const fuera = await request(app).get('/api/cursos').query({ page: 9, limit: 2 });

    expect(segunda.status).toBe(200);
    expect(segunda.body.data).toHaveLength(2);
    expect(segunda.body.meta).toEqual({ page: 2, limit: 2, total: 5, totalPages: 3 });
    expect(fuera.status).toBe(200);
    expect(fuera.body.data).toEqual([]);
    expect(fuera.body.meta.total).toBe(5);
  });

  it.each([
    [{ page: 0 }],
    [{ page: 'x' }],
    [{ limit: 0 }],
    [{ limit: 51 }],
    [{ categoria: 'cocina' }],
    [{ q: 'a'.repeat(101) }],
  ])('un parámetro inválido (%j) responde 400 VALIDACION', async (consulta) => {
    const respuesta = await request(app).get('/api/cursos').query(consulta);

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.code).toBe('VALIDACION');
  });
});

describe('GET /api/cursos/:id', () => {
  it('es público y devuelve el temario ordenado, sin contenido, video ni nota mínima', async () => {
    const curso = await publicado();
    await crearLeccion(modelos, curso, {
      orden: 2,
      titulo: 'Repaso',
      tipo: 'cuestionario',
      notaMinima: 70,
    });
    await crearLeccion(modelos, curso, {
      orden: 1,
      titulo: 'Intro',
      contenido: 'TEXTO-SECRETO-DE-LA-LECCION',
      videoUrl: 'https://video.test/secreto',
    });

    const respuesta = await request(app).get(`/api/cursos/${curso.id}`);

    expect(respuesta.status).toBe(200);
    expect(Object.keys(respuesta.body).sort()).toEqual([...CAMPOS_CATALOGO, 'lecciones'].sort());
    expect(respuesta.body).toMatchObject({ id: curso.id, estado: 'publicado', totalLecciones: 2 });
    expect(respuesta.body.lecciones).toEqual([
      { id: expect.any(Number), titulo: 'Intro', tipo: 'contenido', orden: 1 },
      { id: expect.any(Number), titulo: 'Repaso', tipo: 'cuestionario', orden: 2 },
    ]);
    const texto = JSON.stringify(respuesta.body);
    expect(texto).not.toContain('TEXTO-SECRETO-DE-LA-LECCION');
    expect(texto).not.toContain('video.test');
    expect(texto).not.toContain('notaMinima');
  });

  it('un curso publicado sin lecciones devuelve lecciones []', async () => {
    const curso = await publicado();

    const { body } = await request(app).get(`/api/cursos/${curso.id}`);

    expect(body.lecciones).toEqual([]);
    expect(body.totalLecciones).toBe(0);
  });

  it('un curso archivado se ve con su estado (los inscritos conservan el acceso, D3)', async () => {
    const curso = await publicado({ estado: 'archivado' });

    const respuesta = await request(app).get(`/api/cursos/${curso.id}`);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.estado).toBe('archivado');
  });

  it('un curso en borrador responde 404 NO_ENCONTRADO', async () => {
    const curso = await publicado({ estado: 'borrador' });

    const respuesta = await request(app).get(`/api/cursos/${curso.id}`);

    expect(respuesta.status).toBe(404);
    expect(respuesta.body.error.code).toBe('NO_ENCONTRADO');
    expect(respuesta.body.error.details).toBeNull();
  });

  it('un id que no existe responde 404', async () => {
    const respuesta = await request(app).get('/api/cursos/999999');

    expect(respuesta.status).toBe(404);
    expect(respuesta.body.error.code).toBe('NO_ENCONTRADO');
  });

  it.each(['abc', '0', '-1', '1.5', '99999999999'])(
    'el id %s responde 400 VALIDACION',
    async (id) => {
      const respuesta = await request(app).get(`/api/cursos/${id}`);

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.error.code).toBe('VALIDACION');
    },
  );
});

describe('respuestas públicas del catálogo', () => {
  it('ninguna trae passwordHash, indiceCorrecto, el email del instructor ni su id', async () => {
    const instructor = await crearUsuario(modelos, {
      rol: 'instructor',
      email: 'dueno-del-curso@prueba.test',
    });
    const estudiante = await crearUsuario(modelos);
    const curso = await crearCurso(modelos, instructor, { estado: 'publicado' });
    await crearLeccion(modelos, curso, { orden: 1 });
    const cuestionario = await crearLeccion(modelos, curso, { orden: 2, tipo: 'cuestionario' });
    await crearPregunta(modelos, cuestionario);
    await inscribir(modelos, estudiante, curso);

    const respuestas = [
      await request(app).get('/api/cursos'),
      await request(app).get(`/api/cursos/${curso.id}`),
    ];

    for (const { status, text } of respuestas) {
      expect(status).toBe(200);
      for (const prohibido of [
        'passwordHash',
        'password_hash',
        'indiceCorrecto',
        'indice_correcto',
        'opciones',
        'dueno-del-curso@prueba.test',
        'instructorId',
        'totalInscritos',
      ]) {
        expect(text).not.toContain(prohibido);
      }
    }
  });
});
