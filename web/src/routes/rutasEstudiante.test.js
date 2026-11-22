import { describe, expect, it } from 'vitest';
import { accionDelDetalle, rutaDeContinuar, textoDeAvance } from './rutasEstudiante.js';

const publicado = { id: 7, estado: 'publicado', lecciones: [{ id: 31 }, { id: 32 }] };
const archivado = { ...publicado, estado: 'archivado' };
const estudiante = { id: 1, rol: 'estudiante' };
const instructor = { id: 2, rol: 'instructor' };

describe('accionDelDetalle', () => {
  it.each([
    ['invitado, curso publicado', null, publicado, false, 'ingresar'],
    ['invitado, curso archivado', null, archivado, false, 'archivado'],
    ['instructor, publicado', instructor, publicado, false, null],
    ['instructor, archivado', instructor, archivado, false, null],
    ['estudiante no inscrito, publicado', estudiante, publicado, false, 'inscribirme'],
    ['estudiante no inscrito, archivado', estudiante, archivado, false, 'archivado'],
    ['estudiante inscrito, publicado', estudiante, publicado, true, 'continuar'],
    [
      'estudiante inscrito, archivado (conserva el acceso)',
      estudiante,
      archivado,
      true,
      'continuar',
    ],
  ])('%s → %s', (_caso, usuario, curso, inscrito, esperado) => {
    expect(accionDelDetalle({ usuario, curso, inscrito })).toBe(esperado);
  });
});

describe('rutaDeContinuar', () => {
  const progreso = (...estados) => ({
    lecciones: estados.map((estado, i) => ({ id: 31 + i, estado })),
  });

  it('sin progreso todavía lleva a la primera lección del temario', () => {
    expect(rutaDeContinuar(publicado)).toBe('/cursos/7/lecciones/31');
    expect(rutaDeContinuar(publicado, null)).toBe('/cursos/7/lecciones/31');
  });

  it('recién inscrito (la primera disponible) lleva a la primera lección', () => {
    expect(rutaDeContinuar(publicado, progreso('disponible', 'bloqueada'))).toBe(
      '/cursos/7/lecciones/31',
    );
  });

  it('con la primera completada lleva a la lección disponible', () => {
    expect(rutaDeContinuar(publicado, progreso('completada', 'disponible'))).toBe(
      '/cursos/7/lecciones/32',
    );
  });

  it('con todas completadas (sin disponible) vuelve a la primera lección', () => {
    expect(rutaDeContinuar(publicado, progreso('completada', 'completada'))).toBe(
      '/cursos/7/lecciones/31',
    );
  });

  it('sin lecciones vuelve a Mis cursos, con o sin progreso', () => {
    expect(rutaDeContinuar({ id: 7, lecciones: [] })).toBe('/mis-cursos');
    expect(rutaDeContinuar({ id: 7, lecciones: [] }, { lecciones: [] })).toBe('/mis-cursos');
  });
});

describe('textoDeAvance', () => {
  it.each([
    [{ porcentaje: 0, completado: false }, 'Empezar'],
    [{ porcentaje: 1, completado: false }, 'Continuar'],
    [{ porcentaje: 99, completado: false }, 'Continuar'],
    [{ porcentaje: 100, completado: true }, 'Repasar'],
    [{ porcentaje: 100, completado: false }, 'Repasar'],
    [{ porcentaje: 60, completado: true }, 'Repasar'],
  ])('%j → %s', (avance, esperado) => {
    expect(textoDeAvance(avance)).toBe(esperado);
  });
});
