import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { estadoDeLecciones } from '../src/utils/acceso.js';
import { crearAppConBase } from './app-de-prueba.js';
import { crearCurso, crearLeccion, crearPregunta, inscribir } from './ayudantes/cursos.js';
import { cabeceraDe, crearUsuario } from './ayudantes/sesion.js';

const { app, config, modelos, cerrar } = crearAppConBase();

afterAll(async () => {
  await cerrar();
});

// Curso publicado: 1 contenido → 2 cuestionario (nota mínima 60, dos preguntas) → 3 contenido.
async function escenario({ estado = 'publicado' } = {}) {
  const instructor = await crearUsuario(modelos, { rol: 'instructor' });
  const estudiante = await crearUsuario(modelos);
  const curso = await crearCurso(modelos, instructor, { estado });
  const contenido = await crearLeccion(modelos, curso, {
    titulo: 'Qué es Node',
    contenido: 'Node ejecuta JavaScript fuera del navegador',
    videoUrl: 'https://videos.prueba.test/node',
  });
  const cuestionario = await crearLeccion(modelos, curso, {
    titulo: 'Repaso',
    orden: 2,
    tipo: 'cuestionario',
  });
  const final = await crearLeccion(modelos, curso, { titulo: 'Cierre', orden: 3 });
  const preguntas = [
    await crearPregunta(modelos, cuestionario),
    await crearPregunta(modelos, cuestionario),
  ];
  const inscripcion = await inscribir(modelos, estudiante, curso);
  return { instructor, estudiante, curso, contenido, cuestionario, final, preguntas, inscripcion };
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

const leer = (leccion, usuario) =>
  request(app).get(`/api/lecciones/${leccion.id}`).set(cabeceraDe(usuario, config));

const leerProgreso = (curso, usuario) =>
  request(app).get(`/api/cursos/${curso.id}/progreso`).set(cabeceraDe(usuario, config));

describe('GET /api/lecciones/:id (estudiante inscrito)', () => {
  it('la primera lección de contenido trae solo su lista de campos', async () => {
    const { estudiante, curso, contenido } = await escenario();

    const res = await leer(contenido, estudiante);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: contenido.id,
      cursoId: curso.id,
      titulo: 'Qué es Node',
      tipo: 'contenido',
      orden: 1,
      contenido: 'Node ejecuta JavaScript fuera del navegador',
      videoUrl: 'https://videos.prueba.test/node',
      completada: false,
    });
  });

  it('una lección de contenido ya completada dice completada: true', async () => {
    const { estudiante, contenido, inscripcion } = await escenario();
    await progreso(inscripcion, contenido, { completada: true });

    const res = await leer(contenido, estudiante);

    expect(res.status).toBe(200);
    expect(res.body.completada).toBe(true);
  });

  it('la segunda da 403 LECCION_BLOQUEADA con el título de la anterior hasta completar la primera', async () => {
    const { estudiante, contenido, cuestionario, inscripcion } = await escenario();

    const bloqueada = await leer(cuestionario, estudiante);

    expect(bloqueada.status).toBe(403);
    expect(bloqueada.body.error).toEqual({
      code: 'LECCION_BLOQUEADA',
      message: 'Completa «Qué es Node» para abrir esta lección',
      details: null,
    });

    await progreso(inscripcion, contenido, { completada: true });
    const abierta = await leer(cuestionario, estudiante);

    expect(abierta.status).toBe(200);
  });

  it('la anterior se busca por orden, no por id', async () => {
    const instructor = await crearUsuario(modelos, { rol: 'instructor' });
    const estudiante = await crearUsuario(modelos);
    const curso = await crearCurso(modelos, instructor, { estado: 'publicado' });
    const segunda = await crearLeccion(modelos, curso, { titulo: 'Va segunda', orden: 2 });
    await crearLeccion(modelos, curso, { titulo: 'Va primera', orden: 1 });
    await inscribir(modelos, estudiante, curso);

    const res = await leer(segunda, estudiante);

    expect(res.status).toBe(403);
    expect(res.body.error.message).toBe('Completa «Va primera» para abrir esta lección');
  });

  it('un progreso guardado sin completar no abre la siguiente', async () => {
    const { estudiante, contenido, cuestionario, inscripcion } = await escenario();
    await progreso(inscripcion, contenido, { completada: false });

    const res = await leer(cuestionario, estudiante);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('LECCION_BLOQUEADA');
  });

  it('el progreso de otro estudiante no abre mis lecciones', async () => {
    const { estudiante, curso, contenido, cuestionario } = await escenario();
    const otro = await crearUsuario(modelos);
    const suya = await inscribir(modelos, otro, curso);
    await progreso(suya, contenido, { completada: true });

    const res = await leer(cuestionario, estudiante);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('LECCION_BLOQUEADA');
  });

  it('un cuestionario sin rendir trae sus preguntas por id, sin la respuesta correcta', async () => {
    const { estudiante, curso, contenido, cuestionario, preguntas, inscripcion } =
      await escenario();
    await progreso(inscripcion, contenido, { completada: true });

    const res = await leer(cuestionario, estudiante);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: cuestionario.id,
      cursoId: curso.id,
      titulo: 'Repaso',
      tipo: 'cuestionario',
      orden: 2,
      notaMinima: 60,
      preguntas: preguntas.map((p) => ({ id: p.id, enunciado: p.enunciado, opciones: p.opciones })),
      intentos: 0,
      intentosRestantes: 3,
      mejorNota: null,
      aprobado: false,
    });
    expect(JSON.stringify(res.body)).not.toContain('indiceCorrecto');
  });

  it('un cuestionario reprobado sigue abierto, no aprobado, y deja bloqueada la siguiente', async () => {
    const { estudiante, contenido, cuestionario, final, inscripcion } = await escenario();
    await progreso(inscripcion, contenido, { completada: true });
    await progreso(inscripcion, cuestionario, { intentos: 1, mejorNota: 40 });

    const res = await leer(cuestionario, estudiante);
    const siguiente = await leer(final, estudiante);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      intentos: 1,
      intentosRestantes: 2,
      mejorNota: 40,
      aprobado: false,
    });
    expect(siguiente.status).toBe(403);
    expect(siguiente.body.error.message).toBe('Completa «Repaso» para abrir esta lección');
  });

  it('un cuestionario aprobado dice aprobado y abre la siguiente', async () => {
    const { estudiante, contenido, cuestionario, final, inscripcion } = await escenario();
    await progreso(inscripcion, contenido, { completada: true });
    await progreso(inscripcion, cuestionario, { completada: true, intentos: 2, mejorNota: 60 });

    const res = await leer(cuestionario, estudiante);
    const siguiente = await leer(final, estudiante);

    expect(res.body).toMatchObject({
      intentos: 2,
      intentosRestantes: 1,
      mejorNota: 60,
      aprobado: true,
    });
    expect(siguiente.status).toBe(200);
  });

  it('con los tres intentos usados quedan 0 restantes', async () => {
    const { estudiante, contenido, cuestionario, inscripcion } = await escenario();
    await progreso(inscripcion, contenido, { completada: true });
    await progreso(inscripcion, cuestionario, { intentos: 3, mejorNota: 50 });

    const res = await leer(cuestionario, estudiante);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ intentos: 3, intentosRestantes: 0, aprobado: false });
  });

  it('un cuestionario sin preguntas se puede abrir y trae preguntas: []', async () => {
    const instructor = await crearUsuario(modelos, { rol: 'instructor' });
    const estudiante = await crearUsuario(modelos);
    const curso = await crearCurso(modelos, instructor, { estado: 'publicado' });
    const vacio = await crearLeccion(modelos, curso, { tipo: 'cuestionario' });
    await inscribir(modelos, estudiante, curso);

    const res = await leer(vacio, estudiante);

    expect(res.status).toBe(200);
    expect(res.body.preguntas).toEqual([]);
  });

  it('un curso archivado sigue abierto para quien ya estaba inscrito', async () => {
    const { estudiante, curso, contenido } = await escenario();
    await curso.update({ estado: 'archivado' });

    const res = await leer(contenido, estudiante);

    expect(res.status).toBe(200);
  });
});

describe('GET /api/cursos/:id/progreso (estudiante inscrito)', () => {
  it('sin progreso: la primera disponible, el resto bloqueadas, 0 % y sin contenido', async () => {
    const { estudiante, curso, contenido, cuestionario, final } = await escenario();

    const res = await leerProgreso(curso, estudiante);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      cursoId: curso.id,
      titulo: curso.titulo,
      estado: 'publicado',
      porcentaje: 0,
      completado: false,
      lecciones: [
        {
          id: contenido.id,
          titulo: 'Qué es Node',
          tipo: 'contenido',
          orden: 1,
          estado: 'disponible',
          intentos: null,
          mejorNota: null,
        },
        {
          id: cuestionario.id,
          titulo: 'Repaso',
          tipo: 'cuestionario',
          orden: 2,
          estado: 'bloqueada',
          intentos: 0,
          mejorNota: null,
        },
        {
          id: final.id,
          titulo: 'Cierre',
          tipo: 'contenido',
          orden: 3,
          estado: 'bloqueada',
          intentos: null,
          mejorNota: null,
        },
      ],
    });
  });

  it('a medias: estados, intentos y porcentaje iguales a los de estadoDeLecciones', async () => {
    const { estudiante, curso, contenido, cuestionario, final, inscripcion } = await escenario();
    const progresos = [
      await progreso(inscripcion, contenido, { completada: true }),
      await progreso(inscripcion, cuestionario, { intentos: 2, mejorNota: 50 }),
    ];

    const res = await leerProgreso(curso, estudiante);
    const esperado = estadoDeLecciones(
      [contenido, cuestionario, final].map(({ id, orden }) => ({ id, orden })),
      progresos.map(({ leccionId, completada }) => ({ leccionId, completada })),
    );

    expect(res.status).toBe(200);
    expect(res.body.porcentaje).toBe(esperado.porcentaje);
    expect(res.body.porcentaje).toBe(33);
    expect(res.body.completado).toBe(false);
    expect(res.body.lecciones.map(({ id, estado }) => ({ id, estado }))).toEqual(
      esperado.lecciones,
    );
    expect(res.body.lecciones[1]).toMatchObject({ intentos: 2, mejorNota: 50 });
  });

  it('con todas completadas: 100 % y completado', async () => {
    const { estudiante, curso, contenido, cuestionario, final, inscripcion } = await escenario();
    await progreso(inscripcion, contenido, { completada: true });
    await progreso(inscripcion, cuestionario, { completada: true, intentos: 1, mejorNota: 100 });
    await progreso(inscripcion, final, { completada: true });

    const res = await leerProgreso(curso, estudiante);

    expect(res.body).toMatchObject({ porcentaje: 100, completado: true });
    expect(res.body.lecciones.every((l) => l.estado === 'completada')).toBe(true);
  });

  it('solo cuenta el progreso propio, aunque otro inscrito haya avanzado', async () => {
    const { estudiante, curso, contenido } = await escenario();
    const otro = await crearUsuario(modelos);
    const suya = await inscribir(modelos, otro, curso);
    await progreso(suya, contenido, { completada: true });

    const mio = await leerProgreso(curso, estudiante);
    const suyo = await leerProgreso(curso, otro);

    expect(mio.body.porcentaje).toBe(0);
    expect(suyo.body.porcentaje).toBe(33);
  });

  it('un curso archivado devuelve su progreso con estado archivado', async () => {
    const { estudiante, curso } = await escenario();
    await curso.update({ estado: 'archivado' });

    const res = await leerProgreso(curso, estudiante);

    expect(res.status).toBe(200);
    expect(res.body.estado).toBe('archivado');
  });
});
