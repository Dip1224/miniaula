// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContexto } from '../context/authContexto.js';
import { Layout } from './Layout.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let raiz;
let contenedor;

function montar(ruta) {
  const router = createMemoryRouter(
    [{ element: <Layout />, children: [{ path: '*', element: <p>contenido</p> }] }],
    { initialEntries: [ruta] },
  );
  act(() => {
    raiz.render(
      <AuthContexto value={{ usuario: null, cerrarSesion: vi.fn() }}>
        <RouterProvider router={router} />
      </AuthContexto>,
    );
  });
  return router;
}

beforeEach(() => {
  document.title = 'MiniAula';
  contenedor = document.createElement('div');
  document.body.append(contenedor);
  raiz = createRoot(contenedor);
});

afterEach(() => {
  act(() => raiz.unmount());
  contenedor.remove();
});

describe('Layout', () => {
  it('pone el título de la página y lo cambia al navegar', async () => {
    const router = montar('/cursos');
    expect(document.title).toBe('Cursos disponibles · MiniAula');

    await act(() => router.navigate('/mis-cursos'));
    expect(document.title).toBe('Mis cursos · MiniAula');
  });
});
