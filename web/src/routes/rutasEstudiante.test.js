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
  it('lleva a la primera lección del temario', () => {
    expect(rutaDeContinuar(publicado)).toBe('/cursos/7/lecciones/31');
  });

  it('sin lecciones vuelve a Mis cursos', () => {
    expect(rutaDeContinuar({ id: 7, lecciones: [] })).toBe('/mis-cursos');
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
