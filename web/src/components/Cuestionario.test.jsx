// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { esperar, pulsar } from '../pruebas/dom.js';
import { Cuestionario } from './Cuestionario.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let raiz;
let contenedor;

const PREGUNTA_1 = { id: 11, enunciado: '¿Cuánto es 1 + 1?', opciones: ['1', '2', '3'] };
const PREGUNTA_2 = { id: 12, enunciado: '¿Capital de Bolivia?', opciones: ['Sucre', 'La Paz'] };

function leccionDe(cambios = {}) {
  return {
    id: 22,
    titulo: 'Repaso',
    notaMinima: 70,
    preguntas: [PREGUNTA_1, PREGUNTA_2],
    intentos: 0,
    intentosRestantes: 3,
    mejorNota: null,
    aprobado: false,
    ...cambios,
  };
}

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

function errorDeApi(status, error) {
  return { response: { status, data: { error } } };
}

function diferido() {
  let resolver;
  const promesa = new Promise((r) => {
    resolver = r;
  });
  return { promesa, resolver };
}

async function montar({ leccion = leccionDe(), enviar = vi.fn(), alRendir } = {}) {
  await act(async () => {
    raiz.render(<Cuestionario leccion={leccion} enviar={enviar} alRendir={alRendir} />);
  });
  return enviar;
}

function boton(texto) {
  return [...contenedor.querySelectorAll('button')].find((b) => b.textContent === texto);
}

function formulario() {
  return contenedor.querySelector('form');
}

function opcion(pregunta, indice) {
  return contenedor.querySelectorAll(`input[type="radio"][name="pregunta-${pregunta.id}"]`)[indice];
}

async function elegir(pregunta, indice) {
  await pulsar(opcion(pregunta, indice));
}

async function responderTodo() {
  await elegir(PREGUNTA_1, 1);
  await elegir(PREGUNTA_2, 0);
}

function texto() {
  return contenedor.textContent.replace(/\s+/g, ' ');
}

function alertas() {
  return [...contenedor.querySelectorAll('[role="alert"]')].map((a) => a.textContent);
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

describe('Cuestionario', () => {
  it('cada pregunta va en un fieldset con su legend y sus opciones como radios con label', async () => {
    await montar();

    const grupos = [...contenedor.querySelectorAll('fieldset')];
    expect(grupos).toHaveLength(2);
    expect(grupos[0].querySelector('legend').textContent).toContain(PREGUNTA_1.enunciado);
    expect(grupos[1].querySelector('legend').textContent).toContain(PREGUNTA_2.enunciado);
    const radios = grupos[0].querySelectorAll('input[type="radio"]');
    expect(radios).toHaveLength(3);
    expect(radios[1].closest('label').textContent).toContain('2');
  });

  it('muestra cuántos intentos quedan', async () => {
    await montar({ leccion: leccionDe({ intentos: 2, intentosRestantes: 1 }) });

    expect(texto()).toContain('Te queda 1 intento');
  });

  it('"Enviar respuestas" está deshabilitado hasta responder todas las preguntas', async () => {
    await montar();

    expect(boton('Enviar respuestas').disabled).toBe(true);
    await elegir(PREGUNTA_1, 0);
    expect(boton('Enviar respuestas').disabled).toBe(true);
    await elegir(PREGUNTA_2, 1);
    expect(boton('Enviar respuestas').disabled).toBe(false);
  });

  it('envía una respuesta por pregunta con el índice elegido', async () => {
    const enviar = vi.fn().mockResolvedValue(resultadoDe());
    await montar({ enviar });

    await elegir(PREGUNTA_1, 0);
    await elegir(PREGUNTA_1, 2);
    await elegir(PREGUNTA_2, 1);
    await pulsar(boton('Enviar respuestas'));

    expect(enviar).toHaveBeenCalledTimes(1);
    expect(enviar).toHaveBeenCalledWith([
      { preguntaId: 11, indice: 2 },
      { preguntaId: 12, indice: 1 },
    ]);
  });

  it('doble clic en "Enviar respuestas" hace una sola llamada', async () => {
    const { promesa, resolver } = diferido();
    const enviar = vi.fn().mockReturnValue(promesa);
    await montar({ enviar });
    await responderTodo();

    const enviarBoton = boton('Enviar respuestas');
    await act(async () => {
      enviarBoton.click();
      enviarBoton.click();
    });
    expect(enviar).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolver(resultadoDe());
    });
    await esperar();
    expect(enviar).toHaveBeenCalledTimes(1);
  });

  it('reprobado: muestra el resultado en lugar del formulario y avisa al padre', async () => {
    const resultado = resultadoDe({ nota: 50, intentosRestantes: 2 });
    const enviar = vi.fn().mockResolvedValue(resultado);
    const alRendir = vi.fn();
    await montar({ enviar, alRendir });
    await responderTodo();

    await pulsar(boton('Enviar respuestas'));

    expect(formulario()).toBeNull();
    expect(contenedor.querySelector('[role="status"]')).not.toBeNull();
    expect(texto()).toContain('No aprobaste');
    expect(texto()).toContain('Sacaste 50');
    expect(alRendir).toHaveBeenCalledWith(resultado);
  });

  it('aprobado: muestra el resultado aprobado', async () => {
    const enviar = vi
      .fn()
      .mockResolvedValue(
        resultadoDe({ nota: 100, aprobadoEnEsteIntento: true, aprobado: true, mejorNota: 100 }),
      );
    await montar({ enviar });
    await responderTodo();

    await pulsar(boton('Enviar respuestas'));

    expect(formulario()).toBeNull();
    expect(texto()).toContain('Aprobaste el cuestionario');
    expect(texto()).toContain('Sacaste 100');
  });

  it('aprobado antes y reprobado ahora: dice que sigue aprobado con la mejor nota', async () => {
    const enviar = vi.fn().mockResolvedValue(
      resultadoDe({
        nota: 40,
        aprobadoEnEsteIntento: false,
        aprobado: true,
        mejorNota: 80,
        intento: 2,
        intentosRestantes: 1,
      }),
    );
    await montar({
      leccion: leccionDe({ intentos: 1, intentosRestantes: 2, mejorNota: 80, aprobado: true }),
      enviar,
    });
    await responderTodo();

    await pulsar(boton('Enviar respuestas'));

    expect(texto()).toContain(
      'Esta vez sacaste 40, pero el cuestionario sigue aprobado con tu mejor nota, 80',
    );
  });

  it('"Volver a intentar" limpia las respuestas y vuelve al formulario', async () => {
    const enviar = vi.fn().mockResolvedValue(resultadoDe({ intentosRestantes: 2 }));
    await montar({ enviar });
    await responderTodo();
    await pulsar(boton('Enviar respuestas'));

    await pulsar(boton('Volver a intentar'));

    expect(formulario()).not.toBeNull();
    expect(opcion(PREGUNTA_1, 1).checked).toBe(false);
    expect(opcion(PREGUNTA_2, 0).checked).toBe(false);
    expect(boton('Enviar respuestas').disabled).toBe(true);
    expect(texto()).toContain('Te quedan 2 intentos');
  });

  it('sin intentos restantes después de rendir no ofrece volver a intentar', async () => {
    const enviar = vi
      .fn()
      .mockResolvedValue(resultadoDe({ intento: 3, intentosRestantes: 0, mejorNota: 50 }));
    await montar({ leccion: leccionDe({ intentos: 2, intentosRestantes: 1 }), enviar });
    await responderTodo();

    await pulsar(boton('Enviar respuestas'));

    expect(boton('Volver a intentar')).toBeUndefined();
  });

  it('error 400 con details: muestra el mensaje y los detalles, y deja el formulario', async () => {
    const enviar = vi.fn().mockRejectedValue(
      errorDeApi(400, {
        code: 'VALIDACION',
        message: 'Las respuestas no son válidas',
        details: [
          { campo: 'respuestas.0.indice', mensaje: 'Índice fuera de rango' },
          { campo: 'respuestas', mensaje: 'Falta responder una pregunta' },
        ],
      }),
    );
    const alRendir = vi.fn();
    await montar({ enviar, alRendir });
    await responderTodo();

    await pulsar(boton('Enviar respuestas'));

    const alerta = alertas().join(' ');
    expect(alerta).toContain('Las respuestas no son válidas');
    expect(alerta).toContain('Índice fuera de rango');
    expect(alerta).toContain('Falta responder una pregunta');
    expect(formulario()).not.toBeNull();
    expect(opcion(PREGUNTA_1, 1).checked).toBe(true);
    expect(boton('Enviar respuestas').disabled).toBe(false);
    expect(alRendir).not.toHaveBeenCalled();
  });

  it('sin respuesta del servidor muestra un mensaje de conexión', async () => {
    const enviar = vi.fn().mockRejectedValue(new Error('Network Error'));
    await montar({ enviar });
    await responderTodo();

    await pulsar(boton('Enviar respuestas'));

    expect(alertas().join(' ')).toContain('No se pudo conectar con el servidor');
  });

  it('intentos agotados: sin formulario, con la mejor nota y si aprobó', async () => {
    await montar({
      leccion: leccionDe({ intentos: 3, intentosRestantes: 0, mejorNota: 60, aprobado: false }),
    });

    expect(formulario()).toBeNull();
    expect(boton('Enviar respuestas')).toBeUndefined();
    expect(texto()).toContain('Ya usaste tus 3 intentos');
    expect(texto()).toContain('Tu mejor nota fue 60');
    expect(texto()).toContain('No aprobaste');
  });

  it('intentos agotados con el cuestionario aprobado lo dice', async () => {
    await montar({
      leccion: leccionDe({ intentos: 3, intentosRestantes: 0, mejorNota: 85, aprobado: true }),
    });

    expect(formulario()).toBeNull();
    expect(texto()).toContain('Tu mejor nota fue 85');
    expect(texto()).toContain('Aprobaste el cuestionario');
  });

  it('sin preguntas: avisa y no muestra el formulario', async () => {
    await montar({ leccion: leccionDe({ preguntas: [] }) });

    expect(formulario()).toBeNull();
    expect(texto()).toContain('Este cuestionario todavía no tiene preguntas');
  });
});
