import { act } from 'react';

const PROTOTIPOS = {
  INPUT: HTMLInputElement.prototype,
  TEXTAREA: HTMLTextAreaElement.prototype,
  SELECT: HTMLSelectElement.prototype,
};

export async function esperar() {
  await act(async () => {
    await new Promise((resolver) => setTimeout(resolver, 0));
  });
}

export async function escribir(elemento, valor) {
  const { set } = Object.getOwnPropertyDescriptor(PROTOTIPOS[elemento.tagName], 'value');
  await act(async () => {
    set.call(elemento, valor);
    const evento = elemento.tagName === 'SELECT' ? 'change' : 'input';
    elemento.dispatchEvent(new Event(evento, { bubbles: true }));
  });
}

export async function pulsar(elemento) {
  await act(async () => {
    elemento.click();
  });
  await esperar();
}
