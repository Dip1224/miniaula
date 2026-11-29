// @vitest-environment jsdom
import { act, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { Outlet, RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuth } from '../hooks/useAuth.js';
import { sesionDePrueba, usuarioDePrueba } from '../pruebas/tokenDePrueba.js';
import { CLAVE_SESION } from '../services/sesionGuardada.js';
import { notificarCierre } from '../services/eventosSesion.js';
import { AuthProvider } from './AuthContext.jsx';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const sonda = { auth: null };
let raiz;
let contenedor;

function Sonda() {
  const valor = useAuth();
  useEffect(() => {
    sonda.auth = valor;
  });
  return <p>{valor.usuario?.nombre ?? 'sin sesión'}</p>;
}

function montar(rutaInicial = '/perfil') {
  const router = createMemoryRouter(
    [
      {
        element: (
          <AuthProvider>
            <Outlet />
          </AuthProvider>
        ),
        children: [
          { path: '/perfil', element: <Sonda /> },
          { path: '/login', element: <Sonda /> },
        ],
      },
    ],
    { initialEntries: [rutaInicial] },
  );
  const navegaciones = [];
  router.subscribe((estado) => navegaciones.push(estado.location.pathname));
  act(() => {
    raiz.render(<RouterProvider router={router} />);
  });
  return { router, navegaciones };
}

function guardar(sesion) {
  localStorage.setItem(CLAVE_SESION, JSON.stringify(sesion));
}

beforeEach(() => {
  localStorage.clear();
  sonda.auth = null;
  contenedor = document.createElement('div');
  document.body.append(contenedor);
  raiz = createRoot(contenedor);
});

afterEach(() => {
  act(() => raiz.unmount());
  contenedor.remove();
  vi.useRealTimers();
});

describe('AuthProvider', () => {
  it('rehidrata la sesión guardada al montar', () => {
    const sesion = sesionDePrueba();
    guardar(sesion);

    montar();

    expect(sonda.auth.usuario).toEqual(sesion.usuario);
    expect(sonda.auth.token).toBe(sesion.token);
    expect(sonda.auth.estaAutenticado).toBe(true);
    expect(contenedor.textContent).toBe('Ana Prueba');
  });

  it('dos cierres forzados seguidos navegan una sola vez y conservan el origen', () => {
    guardar(sesionDePrueba());
    const { router, navegaciones } = montar('/perfil?pestana=datos');

    act(() => {
      notificarCierre();
      notificarCierre();
    });

    expect(navegaciones).toEqual(['/login']);
    expect(router.state.historyAction).toBe('REPLACE');
    expect(router.state.location.state).toEqual({
      desde: { pathname: '/perfil', search: '?pestana=datos', hash: '' },
      motivo: 'expirada',
    });
    expect(sonda.auth.usuario).toBeNull();
    expect(sonda.auth.motivoCierre).toBe('expirada');
    expect(localStorage.getItem(CLAVE_SESION)).toBeNull();
  });

  it('un cierre forzado después de cerrar sesión a mano no navega', () => {
    guardar(sesionDePrueba());
    const { navegaciones } = montar();

    act(() => sonda.auth.cerrarSesion());
    act(() => notificarCierre());

    expect(navegaciones).toEqual([]);
    expect(sonda.auth.usuario).toBeNull();
    expect(sonda.auth.motivoCierre).toBe('voluntario');
  });

  it('cierra la sesión al vencer aunque no haya peticiones', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    guardar(sesionDePrueba({ venceEn: Date.now() + 60_000 }));
    const { router } = montar();

    act(() => vi.advanceTimersByTime(60_000));

    expect(sonda.auth.usuario).toBeNull();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('al volver a la pestaña revisa si la sesión venció', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    guardar(sesionDePrueba({ venceEn: Date.now() + 60_000 }));
    const { router } = montar();

    vi.setSystemTime(Date.now() + 120_000);
    act(() => document.dispatchEvent(new Event('visibilitychange')));

    expect(sonda.auth.usuario).toBeNull();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('iniciarSesion guarda la sesión y limpia el motivo', () => {
    montar('/login');
    const sesion = sesionDePrueba();

    act(() => sonda.auth.iniciarSesion(sesion));

    expect(sonda.auth.usuario).toEqual(sesion.usuario);
    expect(sonda.auth.motivoCierre).toBeNull();
    expect(JSON.parse(localStorage.getItem(CLAVE_SESION))).toEqual(sesion);
  });

  it('iniciarSesion con una sesión inválida lanza y no cambia nada', () => {
    montar('/login');
    const { token } = sesionDePrueba();

    expect(() =>
      sonda.auth.iniciarSesion({ token, usuario: usuarioDePrueba({ id: 9 }) }),
    ).toThrow();
    expect(sonda.auth.usuario).toBeNull();
  });

  it('actualizarUsuario reemplaza el usuario guardado', () => {
    guardar(sesionDePrueba());
    montar();
    const nuevo = usuarioDePrueba({ nombre: 'Ana Renombrada' });

    act(() => sonda.auth.actualizarUsuario(nuevo));

    expect(sonda.auth.usuario).toEqual(nuevo);
    expect(JSON.parse(localStorage.getItem(CLAVE_SESION)).usuario).toEqual(nuevo);
  });

  it.each([
    ['un nombre que no es texto', { nombre: {} }],
    ['otro id', { id: 9 }],
  ])('actualizarUsuario con %s lanza y la sesión sigue igual', (_caso, cambios) => {
    const sesion = sesionDePrueba();
    guardar(sesion);
    montar();

    expect(() => sonda.auth.actualizarUsuario(usuarioDePrueba(cambios))).toThrow();
    expect(sonda.auth.usuario).toEqual(sesion.usuario);
  });
});

describe('useAuth', () => {
  it('fuera de AuthProvider lanza', () => {
    function SinProveedor() {
      useAuth();
      return null;
    }
    const consola = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => act(() => raiz.render(<SinProveedor />))).toThrow(/AuthProvider/);
    consola.mockRestore();
  });
});
