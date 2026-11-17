import { afterAll, describe, expect, it } from 'vitest';
import { crearRepositorioProgreso } from '../src/modules/progreso/progreso.repository.js';
import { crearAppConBase } from './app-de-prueba.js';
import { crearCurso, crearLeccion, inscribir } from './ayudantes/cursos.js';
import { crearUsuario } from './ayudantes/sesion.js';

const { modelos, cerrar } = crearAppConBase();
const progreso = crearRepositorioProgreso(modelos);

afterAll(async () => {
  await cerrar();
});

async function cursoConLecciones(instructor, cantidad) {
  const curso = await crearCurso(modelos, instructor, { estado: 'publicado' });
  const lecciones = [];
  for (let orden = cantidad; orden >= 1; orden -= 1) {
    lecciones.push(await crearLeccion(modelos, curso, { orden, titulo: `Lección ${orden}` }));
  }
  return { curso, lecciones };
}

describe('repositorio de progreso', () => {
  it('buscarInscripcion devuelve la inscripción del estudiante en ese curso o null', async () => {
    const instructor = await crearUsuario(modelos, { rol: 'instructor' });
    const estudiante = await crearUsuario(modelos);
    const { curso } = await cursoConLecciones(instructor, 1);
    const { curso: otro } = await cursoConLecciones(instructor, 1);
    const inscripcion = await inscribir(modelos, estudiante, curso);

    expect((await progreso.buscarInscripcion(estudiante.id, curso.id)).id).toBe(inscripcion.id);
    expect(await progreso.buscarInscripcion(estudiante.id, otro.id)).toBeNull();
  });

  it('leccionesDeCursos agrupa por curso y ordena por orden', async () => {
    const instructor = await crearUsuario(modelos, { rol: 'instructor' });
    const a = await cursoConLecciones(instructor, 3);
    const b = await cursoConLecciones(instructor, 2);
    await modelos.Leccion.sequelize.query('ANALYZE lecciones');

    const porCurso = await progreso.leccionesDeCursos([a.curso.id, b.curso.id]);

    expect(porCurso.get(a.curso.id).map((l) => l.orden)).toEqual([1, 2, 3]);
    expect(porCurso.get(b.curso.id).map((l) => l.orden)).toEqual([1, 2]);
    expect(Object.keys(porCurso.get(a.curso.id)[0]).sort()).toEqual([
      'id',
      'orden',
      'tipo',
      'titulo',
    ]);
  });

  it('leccionesDeCursos devuelve una lista vacía para un curso sin lecciones', async () => {
    const instructor = await crearUsuario(modelos, { rol: 'instructor' });
    const curso = await crearCurso(modelos, instructor);

    expect((await progreso.leccionesDeCursos([curso.id])).get(curso.id)).toEqual([]);
  });

  it('progresosDeInscripciones agrupa por inscripción', async () => {
    const instructor = await crearUsuario(modelos, { rol: 'instructor' });
    const { curso, lecciones } = await cursoConLecciones(instructor, 2);
    const [uno, dos] = [await crearUsuario(modelos), await crearUsuario(modelos)];
    const inscripcionUno = await inscribir(modelos, uno, curso);
    const inscripcionDos = await inscribir(modelos, dos, curso);
    await modelos.Progreso.create({
      inscripcionId: inscripcionUno.id,
      leccionId: lecciones[0].id,
      completada: false,
      intentos: 1,
      mejorNota: 40,
    });

    const porInscripcion = await progreso.progresosDeInscripciones([
      inscripcionUno.id,
      inscripcionDos.id,
    ]);

    expect(porInscripcion.get(inscripcionUno.id)).toEqual([
      { leccionId: lecciones[0].id, completada: false, intentos: 1, mejorNota: 40 },
    ]);
    expect(porInscripcion.get(inscripcionDos.id)).toEqual([]);
  });
});
