import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { crearAppConBase } from './app-de-prueba.js';
import { crearAyudantesDeBloqueo } from './ayudantes/bloqueo.js';
import { crearCurso, crearLeccion, inscribir } from './ayudantes/cursos.js';
import { cabeceraDe, crearUsuario } from './ayudantes/sesion.js';

const { app, config, modelos, cerrar } = crearAppConBase();
const { sequelize } = modelos.Curso;
const { mientrasBloqueaElCurso } = crearAyudantesDeBloqueo(modelos);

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

async function instructor() {
  return crearUsuario(modelos, { rol: 'instructor' });
}

function reordenar(curso, usuario, body) {
  return request(app)
    .patch(`/api/cursos/${curso.id}/lecciones/orden`)
    .set(cabeceraDe(usuario, config))
    .send(body);
}

// Inserta las lecciones en el orden físico dado (p. ej. [3, 1, 2]) y devuelve un mapa
// letra → lección según su `orden` (A = 1, B = 2…). Con ANALYZE, Postgres lee la tabla en orden
// físico: sin un ORDER BY la respuesta sale desordenada.
async function cursoDesordenado(yo, ordenesFisicos) {
  const curso = await crearCurso(modelos, yo);
  const porOrden = {};
  for (const orden of ordenesFisicos) {
    porOrden[orden] = await crearLeccion(modelos, curso, { orden, titulo: `Lección ${orden}` });
  }
  await sequelize.query('ANALYZE lecciones');
  const letras = 'ABCDEFGH';
  const lecciones = Object.fromEntries(
    Object.entries(porOrden).map(([orden, leccion]) => [letras[orden - 1], leccion]),
  );
  return { curso, ...lecciones };
}

async function ordenEnLaBase(curso) {
  const filas = await modelos.Leccion.findAll({
    where: { cursoId: curso.id },
    order: [['orden', 'ASC']],
  });
  return filas.map(({ id, orden }) => ({ id, orden }));
}

const esperado = (...lecciones) => lecciones.map(({ id }, i) => ({ id, orden: i + 1 }));

const idsYOrden = (lecciones) => lecciones.map(({ id, orden }) => ({ id, orden }));

describe('PATCH /api/cursos/:id/lecciones/orden', () => {
  it('reordena A, B, C como C, A, B en la respuesta y en la base', async () => {
    const yo = await instructor();
    const { curso, A, B, C } = await cursoDesordenado(yo, [3, 1, 2]);

    const respuesta = await reordenar(curso, yo, { orden: [C.id, A.id, B.id] });

    expect(respuesta.status).toBe(200);
    expect(Object.keys(respuesta.body)).toEqual(['lecciones']);
    expect(idsYOrden(respuesta.body.lecciones)).toEqual(esperado(C, A, B));
    for (const leccion of respuesta.body.lecciones) {
      expect(Object.keys(leccion).sort()).toEqual(CAMPOS_LECCION_INSTRUCTOR);
    }
    expect(respuesta.body.lecciones[0]).toMatchObject({
      titulo: 'Lección 3',
      totalPreguntas: 0,
      rendida: false,
    });
    expect(await ordenEnLaBase(curso)).toEqual(esperado(C, A, B));
  });

  it('si solo cambian algunas, la respuesta igual sale ordenada por el orden nuevo', async () => {
    const yo = await instructor();
    const { curso, A, B, C, D } = await cursoDesordenado(yo, [4, 3, 2, 1]);

    const respuesta = await reordenar(curso, yo, { orden: [A.id, C.id, B.id, D.id] });

    expect(respuesta.status).toBe(200);
    expect(idsYOrden(respuesta.body.lecciones)).toEqual(esperado(A, C, B, D));
    expect(await ordenEnLaBase(curso)).toEqual(esperado(A, C, B, D));
  });

  it('el mismo orden que el actual responde 200 sin cambios y ordenado', async () => {
    const yo = await instructor();
    const { curso, A, B, C } = await cursoDesordenado(yo, [3, 1, 2]);

    const respuesta = await reordenar(curso, yo, { orden: [A.id, B.id, C.id] });

    expect(respuesta.status).toBe(200);
    expect(idsYOrden(respuesta.body.lecciones)).toEqual(esperado(A, B, C));
    expect(await ordenEnLaBase(curso)).toEqual(esperado(A, B, C));
  });

  it('repetir el mismo PATCH responde 200 y deja lo mismo', async () => {
    const yo = await instructor();
    const { curso, A, B, C } = await cursoDesordenado(yo, [1, 2, 3]);
    const body = { orden: [B.id, C.id, A.id] };

    const primera = await reordenar(curso, yo, body);
    const segunda = await reordenar(curso, yo, body);

    expect(primera.status).toBe(200);
    expect(segunda.status).toBe(200);
    expect(segunda.body).toEqual(primera.body);
    expect(await ordenEnLaBase(curso)).toEqual(esperado(B, C, A));
  });

  it('reordena un curso publicado sin inscritos', async () => {
    const yo = await instructor();
    const { curso, A, B } = await cursoDesordenado(yo, [1, 2]);
    await curso.update({ estado: 'publicado' });

    const respuesta = await reordenar(curso, yo, { orden: [B.id, A.id] });

    expect(respuesta.status).toBe(200);
    expect(await ordenEnLaBase(curso)).toEqual(esperado(B, A));
  });

  describe('si no es una permutación exacta responde 400 y el orden no cambia', () => {
    async function otroCurso(yo) {
      const curso = await crearCurso(modelos, yo);
      return crearLeccion(modelos, curso, { orden: 1 });
    }

    const casos = [
      ['falta una', ({ A, C }) => [C.id, A.id]],
      ['sobra una de otro curso', ({ A, B, C, X }) => [C.id, A.id, B.id, X.id]],
      ['cambia una por otra de otro curso', ({ A, C, X }) => [C.id, A.id, X.id]],
      ['un id repetido', ({ A, C }) => [C.id, A.id, A.id]],
      ['un id que no existe', ({ A, B }) => [A.id, B.id, 2147483647]],
      ['la lista vacía', () => []],
      ['101 ids', ({ A }) => Array.from({ length: 101 }, (_v, i) => A.id + i)],
      ['un id 2147483648', ({ A, B }) => [A.id, B.id, 2147483648]],
      ['un id 0', ({ A, B }) => [A.id, B.id, 0]],
      ['un id decimal', ({ A, B, C }) => [A.id, B.id, C.id + 0.5]],
      ['un id como texto', ({ A, B, C }) => [A.id, B.id, String(C.id)]],
    ];

    it.each(casos)('%s', async (_nombre, armar) => {
      const yo = await instructor();
      const { curso, A, B, C } = await cursoDesordenado(yo, [3, 1, 2]);
      const X = await otroCurso(yo);

      const respuesta = await reordenar(curso, yo, { orden: armar({ A, B, C, X }) });

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.error.code).toBe('VALIDACION');
      expect(respuesta.body.error.details.length).toBeGreaterThan(0);
      for (const { campo } of respuesta.body.error.details) {
        expect(campo.startsWith('orden')).toBe(true);
      }
      expect(await ordenEnLaBase(curso)).toEqual(esperado(A, B, C));
    });

    it('sin el campo orden, o con otro campo, responde 400', async () => {
      const yo = await instructor();
      const { curso, A, B } = await cursoDesordenado(yo, [1, 2]);

      const sinOrden = await reordenar(curso, yo, {});
      const conOtro = await reordenar(curso, yo, { orden: [B.id, A.id], cursoId: curso.id });

      expect(sinOrden.status).toBe(400);
      expect(sinOrden.body.error.details).toEqual([
        { campo: 'orden', mensaje: expect.any(String) },
      ]);
      expect(conOtro.status).toBe(400);
      expect(conOtro.body.error.details).toEqual([
        { campo: 'cursoId', mensaje: 'Campo no permitido' },
      ]);
      expect(await ordenEnLaBase(curso)).toEqual(esperado(A, B));
    });
  });

  it('con un inscrito responde 422 CURSO_CON_AVANCE y el orden no cambia', async () => {
    const yo = await instructor();
    const { curso, A, B, C } = await cursoDesordenado(yo, [3, 1, 2]);
    await curso.update({ estado: 'publicado' });
    await inscribir(modelos, await crearUsuario(modelos), curso);

    const respuesta = await reordenar(curso, yo, { orden: [C.id, A.id, B.id] });

    expect(respuesta.status).toBe(422);
    expect(respuesta.body.error).toEqual({
      code: 'CURSO_CON_AVANCE',
      message: 'El curso tiene estudiantes inscritos: no se pueden eliminar ni reordenar lecciones',
      details: null,
    });
    expect(await ordenEnLaBase(curso)).toEqual(esperado(A, B, C));
  });

  it('con un inscrito y una lista que no es permutación, gana el 400 (precedencia)', async () => {
    const yo = await instructor();
    const { curso, A, C } = await cursoDesordenado(yo, [1, 2, 3]);
    await curso.update({ estado: 'publicado' });
    await inscribir(modelos, await crearUsuario(modelos), curso);

    const respuesta = await reordenar(curso, yo, { orden: [C.id, A.id] });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.details).toEqual([{ campo: 'orden', mensaje: expect.any(String) }]);
  });

  describe('compara con lo que hay después del bloqueo', () => {
    it('una lección agregada mientras espera hace que la lista ya no sea permutación: 400', async () => {
      const yo = await instructor();
      const { curso, A, B, C } = await cursoDesordenado(yo, [1, 2, 3]);
      let D;

      const respuesta = await mientrasBloqueaElCurso(
        curso,
        async (transaction) => {
          D = await modelos.Leccion.create(
            {
              titulo: 'Lección 4',
              tipo: 'contenido',
              contenido: 'Texto',
              orden: 4,
              cursoId: curso.id,
            },
            { transaction },
          );
        },
        () => reordenar(curso, yo, { orden: [C.id, A.id, B.id] }),
      );

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.error.details).toEqual([
        { campo: 'orden', mensaje: expect.any(String) },
      ]);
      expect(await ordenEnLaBase(curso)).toEqual(esperado(A, B, C, D));
    });

    it('una inscripción hecha mientras espera da 422 y el orden no cambia', async () => {
      const yo = await instructor();
      const { curso, A, B, C } = await cursoDesordenado(yo, [1, 2, 3]);
      await curso.update({ estado: 'publicado' });
      const estudiante = await crearUsuario(modelos);

      const respuesta = await mientrasBloqueaElCurso(
        curso,
        (transaction) =>
          modelos.Inscripcion.create(
            { estudianteId: estudiante.id, cursoId: curso.id },
            { transaction },
          ),
        () => reordenar(curso, yo, { orden: [C.id, A.id, B.id] }),
      );

      expect(respuesta.status).toBe(422);
      expect(respuesta.body.error.code).toBe('CURSO_CON_AVANCE');
      expect(await ordenEnLaBase(curso)).toEqual(esperado(A, B, C));
    });

    it('si el curso se borra mientras espera, responde 404 "Curso no encontrado"', async () => {
      const yo = await instructor();
      const { curso, A, B } = await cursoDesordenado(yo, [1, 2]);

      const respuesta = await mientrasBloqueaElCurso(
        curso,
        (transaction) => modelos.Curso.destroy({ where: { id: curso.id }, transaction }),
        () => reordenar(curso, yo, { orden: [B.id, A.id] }),
      );

      expect(respuesta.status).toBe(404);
      expect(respuesta.body.error).toMatchObject({
        code: 'NO_ENCONTRADO',
        message: 'Curso no encontrado',
      });
    });
  });
});
