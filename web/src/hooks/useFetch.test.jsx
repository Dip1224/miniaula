// @vitest-environment jsdom
import { act, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useFetch } from './useFetch.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let raiz;
let contenedor;
let capturas;

function Sonda({ clave, cargar }) {
  const resultado = useFetch(() => cargar(clave), [clave]);
  useEffect(() => {
    capturas.push(resultado);
  });
  return null;
}

function crearCargador() {
  const pedidos = [];
  const cargar = vi.fn(
    (clave) => new Promise((resolver, rechazar) => pedidos.push({ clave, resolver, rechazar })),
  );
  return { cargar, pedidos };
}

function montar(clave, cargar) {
  act(() => {
    raiz.render(<Sonda clave={clave} cargar={cargar} />);
  });
}

function ultima() {
  return capturas.at(-1);
}

beforeEach(() => {
  capturas = [];
  contenedor = document.createElement('div');
  document.body.append(contenedor);
  raiz = createRoot(contenedor);
});

afterEach(() => {
  act(() => raiz.unmount());
  contenedor.remove();
});

describe('useFetch', () => {
  it('empieza cargando y después entrega los datos', async () => {
    const { cargar, pedidos } = crearCargador();
    montar('a', cargar);

    expect(ultima()).toMatchObject({ datos: null, error: null, cargando: true });

    await act(async () => pedidos[0].resolver(['curso']));

    expect(ultima()).toMatchObject({ datos: ['curso'], error: null, cargando: false });
    expect(cargar).toHaveBeenCalledTimes(1);
  });

  it('no vuelve a pedir si se renderiza con las mismas dependencias', async () => {
    const { cargar, pedidos } = crearCargador();
    montar('a', cargar);
    await act(async () => pedidos[0].resolver('datos-a'));

    montar('a', cargar);

    expect(cargar).toHaveBeenCalledTimes(1);
    expect(ultima()).toMatchObject({ datos: 'datos-a', cargando: false });
  });

  it('un error queda en error; recargar lo limpia y vuelve a pedir', async () => {
    const { cargar, pedidos } = crearCargador();
    const caida = new Error('caída');
    montar('a', cargar);

    await act(async () => pedidos[0].rechazar(caida));
    expect(ultima()).toMatchObject({ datos: null, error: caida, cargando: false });

    act(() => ultima().recargar());
    expect(ultima()).toMatchObject({ error: null, cargando: true });
    expect(cargar).toHaveBeenCalledTimes(2);

    await act(async () => pedidos[1].resolver('datos-a'));
    expect(ultima()).toMatchObject({ datos: 'datos-a', error: null, cargando: false });
  });

  it('al cambiar las dependencias vuelve a cargando y pide con las nuevas', async () => {
    const { cargar, pedidos } = crearCargador();
    montar('a', cargar);
    await act(async () => pedidos[0].resolver('datos-a'));

    montar('b', cargar);

    expect(ultima().cargando).toBe(true);
    expect(pedidos.map(({ clave }) => clave)).toEqual(['a', 'b']);
  });

  it('una respuesta tardía no pisa la actual', async () => {
    const { cargar, pedidos } = crearCargador();
    montar('a', cargar);
    montar('b', cargar);

    await act(async () => pedidos[1].resolver('datos-b'));
    await act(async () => pedidos[0].resolver('datos-a'));

    expect(ultima()).toMatchObject({ datos: 'datos-b', error: null, cargando: false });
  });

  it('una respuesta vieja que llega antes que la nueva no se muestra', async () => {
    const { cargar, pedidos } = crearCargador();
    montar('a', cargar);
    montar('b', cargar);

    await act(async () => pedidos[0].resolver('datos-a'));
    expect(ultima()).toMatchObject({ datos: null, cargando: true });

    await act(async () => pedidos[1].resolver('datos-b'));
    expect(ultima()).toMatchObject({ datos: 'datos-b', cargando: false });
  });

  it('un error tardío no pisa los datos actuales', async () => {
    const { cargar, pedidos } = crearCargador();
    montar('a', cargar);
    montar('b', cargar);

    await act(async () => pedidos[1].resolver('datos-b'));
    await act(async () => pedidos[0].rechazar(new Error('vieja')));

    expect(ultima()).toMatchObject({ datos: 'datos-b', error: null, cargando: false });
  });

  it('recargar descarta la respuesta que seguía pendiente', async () => {
    const { cargar, pedidos } = crearCargador();
    montar('a', cargar);

    act(() => ultima().recargar());
    await act(async () => pedidos[1].resolver('nueva'));
    await act(async () => pedidos[0].resolver('vieja'));

    expect(ultima()).toMatchObject({ datos: 'nueva', cargando: false });
  });
});
