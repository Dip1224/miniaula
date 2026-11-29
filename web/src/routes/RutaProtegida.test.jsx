// @vitest-environment jsdom
import { act, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import {
  MemoryRouter,
  Route,
  RouterProvider,
  Routes,
  createMemoryRouter,
  useLocation,
} from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Navbar } from '../components/Navbar.jsx';
import { AuthProvider } from '../context/AuthContext.jsx';
import { AuthContexto } from '../context/authContexto.js';
import { sesionDePrueba } from '../pruebas/tokenDePrueba.js';
import { notificarCierre } from '../services/eventosSesion.js';
import { CLAVE_SESION } from '../services/sesionGuardada.js';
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

function montarConSesion() {
  localStorage.setItem(CLAVE_SESION, JSON.stringify(sesionDePrueba()));
  const sonda = { ubicacion: null };
  function Login() {
    const ubicacion = useLocation();
    useEffect(() => {
      sonda.ubicacion = ubicacion;
    });
    return <p>Login</p>;
  }
  act(() => {
    raiz.render(
      <MemoryRouter initialEntries={['/mis-cursos']}>
        <AuthProvider>
          <Navbar />
          <Routes>
            <Route path="/" element={<p>Inicio</p>} />
            <Route path="/login" element={<Login />} />
            <Route element={<RutaProtegida />}>
              <Route path="/mis-cursos" element={<Protegido />} />
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );
  });
  return sonda;
}

beforeEach(() => {
  localStorage.clear();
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

  it('al cerrar sesión a mano va a login sin recordar la pantalla', () => {
    const sonda = montarConSesion();
    const salir = [...contenedor.querySelectorAll('button')].find(
      (boton) => boton.textContent === 'Cerrar sesión',
    );

    act(() => salir.click());

    expect(sonda.ubicacion.pathname).toBe('/login');
    expect(sonda.ubicacion.state?.desde).toBeUndefined();
  });

  it('al vencer la sesión va a login y guarda de dónde venía', () => {
    const sonda = montarConSesion();

    act(() => notificarCierre());

    expect(sonda.ubicacion.pathname).toBe('/login');
    expect(sonda.ubicacion.state).toEqual({
      desde: { pathname: '/mis-cursos', search: '', hash: '' },
      motivo: 'expirada',
    });
  });
});
