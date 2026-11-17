import { describe, expect, it } from 'vitest';
import { estadoDeLecciones, primeraDisponible } from '../src/utils/acceso.js';

const lecciones = (...ordenes) => ordenes.map((orden) => ({ id: orden * 10, orden }));
const completada = (leccionId) => ({ leccionId, completada: true });
const pendiente = (leccionId) => ({ leccionId, completada: false });
const estados = (resultado) => resultado.lecciones.map(({ id, estado }) => [id, estado]);

describe('estadoDeLecciones', () => {
  it('sin lecciones da 0 % y no completado', () => {
    expect(estadoDeLecciones([], [])).toEqual({ lecciones: [], porcentaje: 0, completado: false });
  });

  it('devuelve las lecciones por orden aunque lleguen desordenadas', () => {
    const resultado = estadoDeLecciones(lecciones(3, 1, 2), []);

    expect(resultado.lecciones.map(({ id }) => id)).toEqual([10, 20, 30]);
  });

  it('sin progreso deja disponible solo la primera', () => {
    expect(estados(estadoDeLecciones(lecciones(1, 2, 3), []))).toEqual([
      [10, 'disponible'],
      [20, 'bloqueada'],
      [30, 'bloqueada'],
    ]);
  });

  it('un progreso sin completar en la segunda deja bloqueada la tercera', () => {
    const resultado = estadoDeLecciones(lecciones(1, 2, 3), [completada(10), pendiente(20)]);

    expect(estados(resultado)).toEqual([
      [10, 'completada'],
      [20, 'disponible'],
      [30, 'bloqueada'],
    ]);
    expect(resultado.porcentaje).toBe(33);
    expect(resultado.completado).toBe(false);
  });

  it('con todas completadas da 100 % y completado', () => {
    const resultado = estadoDeLecciones(lecciones(1, 2), [completada(10), completada(20)]);

    expect(resultado).toMatchObject({ porcentaje: 100, completado: true });
  });

  it('una lección nueva al final de un curso terminado queda disponible y lo reabre', () => {
    const resultado = estadoDeLecciones(lecciones(1, 2, 3, 4), [
      completada(10),
      completada(20),
      completada(30),
    ]);

    expect(estados(resultado).at(-1)).toEqual([40, 'disponible']);
    expect(resultado).toMatchObject({ porcentaje: 75, completado: false });
  });

  it('redondea el porcentaje al entero más cercano', () => {
    const resultado = estadoDeLecciones(lecciones(1, 2, 3), [completada(10), completada(20)]);

    expect(resultado.porcentaje).toBe(67);
  });

  it('no esconde una lección completada aunque la anterior no lo esté', () => {
    const resultado = estadoDeLecciones(lecciones(1, 2, 3), [completada(20)]);

    expect(estados(resultado)).toEqual([
      [10, 'disponible'],
      [20, 'completada'],
      [30, 'disponible'],
    ]);
  });

  it('ignora progresos de lecciones que no son del curso', () => {
    const resultado = estadoDeLecciones(lecciones(1), [completada(999)]);

    expect(resultado).toMatchObject({ porcentaje: 0, completado: false });
  });
});

describe('primeraDisponible', () => {
  it('devuelve la primera lección disponible', () => {
    const resultado = estadoDeLecciones(lecciones(1, 2, 3), [completada(10)]);

    expect(primeraDisponible(resultado)).toBe(20);
  });

  it('devuelve null si todo está completado o no hay lecciones', () => {
    expect(primeraDisponible(estadoDeLecciones(lecciones(1), [completada(10)]))).toBeNull();
    expect(primeraDisponible(estadoDeLecciones([], []))).toBeNull();
  });
});
