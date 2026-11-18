// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ResultadoIntento } from './ResultadoIntento.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let raiz;
let contenedor;

function resultadoDe(cambios = {}) {
  return {
    nota: 50,
    aprobadoEnEsteIntento: false,
    aprobado: false,
    notaMinima: 70,
    intento: 1,
    intentosRestantes: 2,
    mejorNota: 50,
    cursoCompletado: false,
    ...cambios,
  };
}

async function montar(resultado) {
  await act(async () => {
    raiz.render(<ResultadoIntento resultado={resultado} />);
  });
}

function estado() {
  return contenedor.querySelector('[role="status"]');
}

function texto() {
  return contenedor.textContent.replace(/\s+/g, ' ');
}

beforeEach(() => {
  contenedor = document.createElement('div');
  document.body.appendChild(contenedor);
  raiz = createRoot(contenedor);
});

afterEach(() => {
  act(() => raiz.unmount());
  contenedor.remove();
});

describe('ResultadoIntento', () => {
  it('se anuncia como estado', async () => {
    await montar(resultadoDe());

    expect(estado()).not.toBeNull();
    expect(estado().textContent).toContain('50');
  });

  it('reprobado: dice que no aprobó, con la nota, la mínima, los intentos y la mejor nota', async () => {
    await montar(resultadoDe({ nota: 40, mejorNota: 60, intentosRestantes: 1, intento: 2 }));

    expect(texto()).toContain('No aprobaste');
    expect(texto()).toContain('Sacaste 40');
    expect(texto()).toContain('Nota mínima: 70');
    expect(texto()).toContain('Intentos restantes: 1');
    expect(texto()).toContain('Mejor nota: 60');
    expect(texto()).not.toContain('Aprobaste el cuestionario');
  });

  it('aprobado en este intento: felicita y no dice que reprobó', async () => {
    await montar(
      resultadoDe({ nota: 90, aprobadoEnEsteIntento: true, aprobado: true, mejorNota: 90 }),
    );

    expect(texto()).toContain('Aprobaste el cuestionario');
    expect(texto()).toContain('Sacaste 90');
    expect(texto()).not.toContain('No aprobaste');
    expect(texto()).not.toContain('sigue aprobado');
  });

  it('aprobado antes y reprobado ahora: aclara que el cuestionario sigue aprobado', async () => {
    await montar(
      resultadoDe({ nota: 40, aprobadoEnEsteIntento: false, aprobado: true, mejorNota: 80 }),
    );

    expect(texto()).toContain(
      'Esta vez sacaste 40, pero el cuestionario sigue aprobado con tu mejor nota, 80',
    );
    expect(texto()).not.toContain('No aprobaste');
  });

  it('avisa cuando el intento completó el curso', async () => {
    await montar(
      resultadoDe({
        nota: 100,
        aprobadoEnEsteIntento: true,
        aprobado: true,
        mejorNota: 100,
        cursoCompletado: true,
      }),
    );

    expect(texto()).toContain('Completaste el curso');
  });
});
