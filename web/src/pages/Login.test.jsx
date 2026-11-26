// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Outlet, RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext.jsx';
import { cuerpoDe, respuestaDeError, servidor } from '../pruebas/apiDePrueba.js';
import { escribir, esperar, pulsar } from '../pruebas/dom.js';
import { sesionDePrueba, usuarioDePrueba } from '../pruebas/tokenDePrueba.js';
import { CLAVE_SESION } from '../services/sesionGuardada.js';
import Login from './Login.jsx';

vi.mock('../services/api.js', async () => {
  const { crearApiDePrueba } = await import('../pruebas/apiDePrueba.js');
  return { api: crearApiDePrueba() };
});

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let raiz;
let contenedor;

async function montar(entrada = '/login') {
  const router = createMemoryRouter(
    [
      {
        element: (
          <AuthProvider>
            <Outlet />
          </AuthProvider>
        ),
        children: [
          { path: '/login', element: <Login /> },
          { path: '/registro', element: <p>Registro</p> },
          { path: '/cursos', element: <p>Pantalla de estudiante</p> },
          { path: '/instructor/cursos', element: <p>Pantalla de instructor</p> },
          { path: '/perfil', element: <p>Pantalla de perfil</p> },
        ],
      },
    ],
    { initialEntries: [entrada] },
  );
  await act(async () => {
    raiz.render(<RouterProvider router={router} />);
  });
  return router;
}

const campo = (nombre) => contenedor.querySelector(`#login-${nombre}`);
const errorDe = (nombre) => contenedor.querySelector(`#login-${nombre}-error`)?.textContent ?? null;
const alerta = () => contenedor.querySelector('[role="alert"]')?.textContent ?? null;
const botonEnviar = () => contenedor.querySelector('button[type="submit"]');
const sesionGuardada = () => JSON.parse(localStorage.getItem(CLAVE_SESION));

async function ingresar(email = '  Ana@Prueba.test ', password = 'MiniAula2026!') {
  await escribir(campo('email'), email);
  await escribir(campo('password'), password);
  await pulsar(botonEnviar());
}

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  contenedor = document.createElement('div');
  document.body.append(contenedor);
  raiz = createRoot(contenedor);
});

afterEach(() => {
  act(() => raiz.unmount());
  contenedor.remove();
});

describe('Login', () => {
  it('muestra los campos con su etiqueta y un enlace al registro', async () => {
    await montar();

    expect(contenedor.querySelector('h1').textContent).toBe('Ingresar');
    expect(contenedor.querySelector('label[for="login-email"]').textContent).toBe('Email');
    expect(contenedor.querySelector('label[for="login-password"]').textContent).toBe('Contraseña');
    expect(campo('password').type).toBe('password');
    expect(contenedor.querySelector('a[href="/registro"]')).not.toBeNull();
  });

  it('con los campos vacíos marca los errores, enfoca el primero y no llama a la API', async () => {
    await montar();

    await pulsar(botonEnviar());

    expect(errorDe('email')).toBe('Ingresa tu email');
    expect(errorDe('password')).toBe('Ingresa tu contraseña');
    expect(campo('email').getAttribute('aria-invalid')).toBe('true');
    expect(campo('email').getAttribute('aria-describedby')).toBe('login-email-error');
    expect(document.activeElement).toBe(campo('email'));
    expect(servidor.responder).not.toHaveBeenCalled();
  });

  it('envía el email recortado y, si entra un estudiante, va a su pantalla y guarda la sesión', async () => {
    const sesion = sesionDePrueba();
    servidor.responder.mockResolvedValue({ data: sesion });
    const router = await montar();

    await ingresar();

    const [config] = servidor.responder.mock.calls[0];
    expect(config.method).toBe('post');
    expect(config.url).toBe('/auth/login');
    expect(cuerpoDe(config)).toEqual({ email: 'Ana@Prueba.test', password: 'MiniAula2026!' });
    expect(router.state.location.pathname).toBe('/cursos');
    expect(contenedor.textContent).toBe('Pantalla de estudiante');
    expect(sesionGuardada()).toEqual(sesion);
  });

  it('si entra un instructor, va a sus cursos', async () => {
    servidor.responder.mockResolvedValue({
      data: sesionDePrueba({ usuario: usuarioDePrueba({ id: 2, rol: 'instructor' }) }),
    });
    const router = await montar();

    await ingresar();

    expect(router.state.location.pathname).toBe('/instructor/cursos');
  });

  it('vuelve a la pantalla que lo mandó a login', async () => {
    servidor.responder.mockResolvedValue({ data: sesionDePrueba() });
    const router = await montar({
      pathname: '/login',
      state: { desde: { pathname: '/perfil', search: '', hash: '' } },
    });

    await ingresar();

    expect(router.state.location.pathname).toBe('/perfil');
  });

  it('avisa si la sesión anterior expiró', async () => {
    await montar({ pathname: '/login', state: { motivo: 'expirada' } });

    expect(contenedor.querySelector('[role="status"]').textContent).toBe(
      'Tu sesión expiró. Ingresa de nuevo.',
    );
  });

  it('un 401 muestra credenciales incorrectas, no navega y no cierra la sesión guardada', async () => {
    const otra = sesionDePrueba({ usuario: usuarioDePrueba({ id: 9 }) });
    localStorage.setItem(CLAVE_SESION, JSON.stringify(otra));
    servidor.responder.mockResolvedValue(
      respuestaDeError(401, 'CREDENCIALES_INVALIDAS', 'Email o contraseña incorrectos'),
    );
    const router = await montar();

    await ingresar();

    expect(alerta()).toBe('Email o contraseña incorrectos');
    expect(router.state.location.pathname).toBe('/login');
    expect(sesionGuardada()).toEqual(otra);
    expect(botonEnviar().disabled).toBe(false);
  });

  it('un 429 muestra el mensaje de demasiados intentos', async () => {
    servidor.responder.mockResolvedValue(
      respuestaDeError(
        429,
        'DEMASIADOS_INTENTOS',
        'Demasiados intentos fallidos; espera unos minutos',
      ),
    );
    await montar();

    await ingresar();

    expect(alerta()).toBe('Demasiados intentos fallidos; espera unos minutos');
  });

  it('un error de validación de la API se pinta en su campo', async () => {
    servidor.responder.mockResolvedValue(
      respuestaDeError(400, 'VALIDACION', 'Datos inválidos', [
        { campo: 'email', mensaje: 'Email inválido' },
      ]),
    );
    await montar();

    await ingresar();

    expect(errorDe('email')).toBe('Email inválido');
    expect(alerta()).toBeNull();
    expect(document.activeElement).toBe(campo('email'));
  });

  it('el error de un campo que el formulario no tiene se muestra arriba', async () => {
    servidor.responder.mockResolvedValue(
      respuestaDeError(400, 'VALIDACION', 'Datos inválidos', [
        { campo: 'rol', mensaje: 'Campo no permitido' },
        { campo: 'password', mensaje: 'Contraseña inválida' },
      ]),
    );
    await montar();

    await ingresar();

    expect(alerta()).toBe('rol: Campo no permitido');
    expect(errorDe('password')).toBe('Contraseña inválida');
    expect(document.activeElement).toBe(campo('password'));
  });

  it('sin conexión muestra un mensaje claro', async () => {
    servidor.responder.mockRejectedValue(new Error('Network Error'));
    await montar();

    await ingresar();

    expect(alerta()).toBe('No se pudo conectar con el servidor');
  });

  it('mientras envía deshabilita el botón y lo vuelve a habilitar al terminar', async () => {
    let terminar;
    servidor.responder.mockReturnValue(
      new Promise((resolver) => {
        terminar = resolver;
      }),
    );
    await montar();

    await ingresar();
    expect(botonEnviar().disabled).toBe(true);
    expect(botonEnviar().textContent).toBe('Ingresando…');

    terminar(respuestaDeError(401, 'CREDENCIALES_INVALIDAS', 'Email o contraseña incorrectos'));
    await esperar();

    expect(botonEnviar().disabled).toBe(false);
    expect(botonEnviar().textContent).toBe('Ingresar');
  });
});
