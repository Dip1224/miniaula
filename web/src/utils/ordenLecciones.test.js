import { describe, expect, it } from 'vitest';
import { moverLeccion } from './ordenLecciones.js';

describe('moverLeccion', () => {
  it('bajar la primera la cambia de lugar con la segunda', () => {
    expect(moverLeccion([11, 12, 13], 0, 'abajo')).toEqual([12, 11, 13]);
  });

  it('subir la última la cambia de lugar con la anterior', () => {
    expect(moverLeccion([11, 12, 13], 2, 'arriba')).toEqual([11, 13, 12]);
  });

  it('en los bordes devuelve la misma lista', () => {
    expect(moverLeccion([11, 12, 13], 0, 'arriba')).toEqual([11, 12, 13]);
    expect(moverLeccion([11, 12, 13], 2, 'abajo')).toEqual([11, 12, 13]);
  });

  it('con un índice fuera de la lista o una dirección desconocida devuelve la misma lista', () => {
    expect(moverLeccion([11, 12, 13], 5, 'arriba')).toEqual([11, 12, 13]);
    expect(moverLeccion([11, 12, 13], -1, 'abajo')).toEqual([11, 12, 13]);
    expect(moverLeccion([11, 12, 13], 1, 'costado')).toEqual([11, 12, 13]);
  });

  it('no modifica la lista que recibe', () => {
    const ids = [11, 12, 13];
    moverLeccion(ids, 1, 'arriba');
    expect(ids).toEqual([11, 12, 13]);
  });
});
