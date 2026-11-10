import { describe, expect, it } from 'vitest';
import { aOffset, esquemaPaginacion, respuestaPaginada } from '../src/utils/paginacion.js';

describe('esquemaPaginacion', () => {
  it('usa page 1 y limit 10 por defecto', () => {
    expect(esquemaPaginacion.parse({})).toEqual({ page: 1, limit: 10 });
  });

  it('convierte los textos de la query a número', () => {
    expect(esquemaPaginacion.parse({ page: '2', limit: '50' })).toEqual({ page: 2, limit: 50 });
  });

  it.each([
    ['limit mayor a 50', { limit: '51' }],
    ['limit cero', { limit: '0' }],
    ['page no numérica', { page: 'abc' }],
    ['page cero', { page: '0' }],
    ['page decimal', { page: '1.5' }],
  ])('rechaza %s', (_caso, query) => {
    expect(esquemaPaginacion.safeParse(query).success).toBe(false);
  });
});

describe('aOffset', () => {
  it('calcula el desplazamiento de la página', () => {
    expect(aOffset({ page: 3, limit: 10 })).toEqual({ offset: 20, limit: 10 });
  });
});

describe('respuestaPaginada', () => {
  it('calcula totalPages redondeando hacia arriba', () => {
    expect(respuestaPaginada(['a'], 23, { page: 1, limit: 10 })).toEqual({
      data: ['a'],
      meta: { page: 1, limit: 10, total: 23, totalPages: 3 },
    });
  });

  it('sin resultados da totalPages 0', () => {
    expect(respuestaPaginada([], 0, { page: 1, limit: 10 }).meta.totalPages).toBe(0);
  });

  it('una página más allá del final trae data vacía', () => {
    const filas = Array.from({ length: 23 }, (_valor, indice) => indice);
    const { offset, limit } = aOffset({ page: 5, limit: 10 });
    const pagina = filas.slice(offset, offset + limit);

    expect(respuestaPaginada(pagina, filas.length, { page: 5, limit })).toEqual({
      data: [],
      meta: { page: 5, limit: 10, total: 23, totalPages: 3 },
    });
  });
});
