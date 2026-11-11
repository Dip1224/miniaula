// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AuthContexto } from '../context/authContexto.js';
import { RutaProtegida } from './RutaProtegida.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let raiz;
let contenedor;
let rendersProtegidos;

function Protegido() {
  rendersProtegidos.push('render');
  return <p>Contenido protegido</p>;
}

function montar({ usuario, rutaInicial }) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <p>Inicio</p> },
      { path: '/login', element: <p>Login</p> },
      {
        element: <RutaProtegida roles={['instructor']} />,
        children: [{ path: '/solo-instructor', element: <Protegido /> }],
      },
    ],
    { initialEntries: [rutaInicial] },
  );
  const auth = { usuario, motivoCierre: null };
  act(() => {
    raiz.render(
      <AuthContexto value={auth}>
        <RouterProvider router={router} />
      </AuthContexto>,
    );
  });
  return router;
}

beforeEach(() => {
  rendersProtegidos = [];
  contenedor = document.createElement('div');
  document.body.append(contenedor);
  raiz = createRoot(contenedor);
});

afterEach(() => {
  act(() => raiz.unmount());
  contenedor.remove();
});

describe('RutaProtegida', () => {
  it('un estudiante en una ruta de instructor va a la portada sin ver el contenido', () => {
    const router = montar({
      usuario: { id: 1, rol: 'estudiante' },
      rutaInicial: '/solo-instructor',
    });

    expect(router.state.location.pathname).toBe('/');
    expect(router.state.historyAction).toBe('REPLACE');
    expect(contenedor.textContent).toBe('Inicio');
    expect(rendersProtegidos).toEqual([]);
  });

  it('sin sesión va a login y guarda de dónde venía', () => {
    const router = montar({ usuario: null, rutaInicial: '/solo-instructor?x=1' });

    expect(router.state.location.pathname).toBe('/login');
    expect(router.state.historyAction).toBe('REPLACE');
    expect(router.state.location.state.desde).toEqual({
      pathname: '/solo-instructor',
      search: '?x=1',
      hash: '',
    });
    expect(rendersProtegidos).toEqual([]);
  });

  it('un instructor se queda y ve el contenido', () => {
    const router = montar({
      usuario: { id: 2, rol: 'instructor' },
      rutaInicial: '/solo-instructor',
    });

    expect(router.state.location.pathname).toBe('/solo-instructor');
    expect(contenedor.textContent).toBe('Contenido protegido');
  });
});
