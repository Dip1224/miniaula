// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContexto } from '../context/authContexto.js';
import { usuarioDePrueba } from '../pruebas/tokenDePrueba.js';
import { pulsar } from '../pruebas/dom.js';
import { Navbar } from './Navbar.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let raiz;
let contenedor;
let cerrarSesion;

function montar(usuario) {
  const router = createMemoryRouter([{ path: '*', element: <Navbar /> }], {
    initialEntries: ['/cursos'],
  });
  act(() => {
    raiz.render(
      <AuthContexto value={{ usuario, cerrarSesion }}>
        <RouterProvider router={router} />
      </AuthContexto>,
    );
  });
  return router;
}

function enlaces() {
  return [...contenedor.querySelectorAll('nav a')]
    .slice(1)
    .map((a) => [a.textContent, a.getAttribute('href')]);
}

const botonSalir = () =>
  [...contenedor.querySelectorAll('button')].find((b) => /Cerrar/.test(b.textContent));

beforeEach(() => {
  cerrarSesion = vi.fn();
  contenedor = document.createElement('div');
  document.body.append(contenedor);
  raiz = createRoot(contenedor);
});

afterEach(() => {
  act(() => raiz.unmount());
  contenedor.remove();
});

describe('Navbar', () => {
  it('el invitado ve catálogo, ingresar y crear cuenta, sin salir', () => {
    montar(null);

    expect(enlaces()).toEqual([
      ['Catálogo', '/cursos'],
      ['Ingresar', '/login'],
      ['Crear cuenta', '/registro'],
    ]);
    expect(botonSalir()).toBeUndefined();
  });

  it('el estudiante ve catálogo, mis cursos y perfil, con su nombre y salir', () => {
    montar(usuarioDePrueba({ rol: 'estudiante' }));

    expect(enlaces()).toEqual([
      ['Catálogo', '/cursos'],
      ['Mis cursos', '/mis-cursos'],
      ['Perfil', '/perfil'],
    ]);
    expect(contenedor.textContent).toContain('Ana Prueba');
    expect(botonSalir()).toBeDefined();
  });

  it('el instructor ve solo sus cursos y perfil, sin catálogo ni enlaces de invitado', () => {
    montar(usuarioDePrueba({ rol: 'instructor' }));

    expect(enlaces()).toEqual([
      ['Mis cursos', '/instructor/cursos'],
      ['Perfil', '/perfil'],
    ]);
    expect(botonSalir()).toBeDefined();
  });

  it('el enlace de la sección actual queda marcado', () => {
    montar(null);

    const actual = contenedor.querySelector('nav a[aria-current="page"]');
    expect(actual.textContent).toBe('Catálogo');
  });

  it('salir cierra la sesión y vuelve a la portada', async () => {
    const router = montar(usuarioDePrueba());

    await pulsar(botonSalir());

    expect(cerrarSesion).toHaveBeenCalledTimes(1);
    expect(router.state.location.pathname).toBe('/');
  });
});
