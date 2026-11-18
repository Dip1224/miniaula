import { describe, expect, it } from 'vitest';
import { campoDelFormulario, esquemaPregunta, valoresDePregunta } from './esquemaPregunta.js';

function entrada(cambios = {}) {
  return {
    enunciado: '  ¿Cuánto es 1 + 1?  ',
    opciones: [{ texto: ' 1 ' }, { texto: '2' }],
    indiceCorrecto: 1,
    ...cambios,
  };
}

function mensajes(resultado) {
  return resultado.error.issues.map(({ path, message }) => [path.join('.'), message]);
}

describe('esquemaPregunta', () => {
  it('recorta los textos y devuelve las opciones como lista de textos', () => {
    expect(esquemaPregunta.parse(entrada())).toEqual({
      enunciado: '¿Cuánto es 1 + 1?',
      opciones: ['1', '2'],
      indiceCorrecto: 1,
    });
  });

  it('el enunciado va de 1 a 500 caracteres', () => {
    expect(mensajes(esquemaPregunta.safeParse(entrada({ enunciado: '   ' })))).toEqual([
      ['enunciado', 'Escribe el enunciado'],
    ]);
    expect(esquemaPregunta.safeParse(entrada({ enunciado: 'a'.repeat(500) })).success).toBe(true);
    expect(mensajes(esquemaPregunta.safeParse(entrada({ enunciado: 'a'.repeat(501) })))).toEqual([
      ['enunciado', 'El enunciado puede tener hasta 500 caracteres'],
    ]);
  });

  it('pide de 2 a 6 opciones', () => {
    const una = esquemaPregunta.safeParse(
      entrada({ opciones: [{ texto: 'a' }], indiceCorrecto: 0 }),
    );
    expect(mensajes(una)).toEqual([['opciones', 'Agrega al menos 2 opciones']]);

    const seis = Array.from({ length: 6 }, (_, i) => ({ texto: `o${i}` }));
    expect(esquemaPregunta.safeParse(entrada({ opciones: seis })).success).toBe(true);
    const siete = [...seis, { texto: 'o6' }];
    expect(mensajes(esquemaPregunta.safeParse(entrada({ opciones: siete })))).toEqual([
      ['opciones', 'Puede haber hasta 6 opciones'],
    ]);
  });

  it('cada opción va de 1 a 200 caracteres', () => {
    const vacia = esquemaPregunta.safeParse(entrada({ opciones: [{ texto: '' }, { texto: 'b' }] }));
    expect(mensajes(vacia)).toEqual([['opciones.0.texto', 'Escribe la opción']]);

    const larga = esquemaPregunta.safeParse(
      entrada({ opciones: [{ texto: 'a'.repeat(201) }, { texto: 'b' }] }),
    );
    expect(mensajes(larga)).toEqual([
      ['opciones.0.texto', 'La opción puede tener hasta 200 caracteres'],
    ]);
  });

  it('exige marcar una opción correcta que exista', () => {
    for (const indiceCorrecto of [null, undefined, -1, 2, 1.5]) {
      const resultado = esquemaPregunta.safeParse(entrada({ indiceCorrecto }));
      expect(mensajes(resultado)).toEqual([['indiceCorrecto', 'Marca cuál es la opción correcta']]);
    }
    expect(esquemaPregunta.safeParse(entrada({ indiceCorrecto: 0 })).success).toBe(true);
  });
});

describe('valoresDePregunta', () => {
  it('una pregunta nueva empieza con dos opciones vacías y ninguna marcada', () => {
    expect(valoresDePregunta()).toEqual({
      enunciado: '',
      opciones: [{ texto: '' }, { texto: '' }],
      indiceCorrecto: null,
    });
  });

  it('al editar precarga el texto pero no la correcta', () => {
    const pregunta = { id: 5, enunciado: '¿1 + 1?', opciones: ['1', '2', '3'] };
    expect(valoresDePregunta(pregunta)).toEqual({
      enunciado: '¿1 + 1?',
      opciones: [{ texto: '1' }, { texto: '2' }, { texto: '3' }],
      indiceCorrecto: null,
    });
  });
});

describe('campoDelFormulario', () => {
  it('lleva el error de una opción de la API al campo de su texto', () => {
    expect(campoDelFormulario('opciones.2')).toBe('opciones.2.texto');
    expect(campoDelFormulario('opciones')).toBe('opciones');
    expect(campoDelFormulario('enunciado')).toBe('enunciado');
    expect(campoDelFormulario('indiceCorrecto')).toBe('indiceCorrecto');
  });
});
