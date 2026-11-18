// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Outlet, RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext.jsx';
import { cuerpoDe, respuestaDeError, servidor } from '../pruebas/apiDePrueba.js';
import { escribir, pulsar } from '../pruebas/dom.js';
import { sesionDePrueba, usuarioDePrueba } from '../pruebas/tokenDePrueba.js';
import { CLAVE_SESION } from '../services/sesionGuardada.js';
import Registro from './Registro.jsx';

vi.mock('../services/api.js', async () => {
  const { crearApiDePrueba } = await import('../pruebas/apiDePrueba.js');
  return { api: crearApiDePrueba() };
});

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let raiz;
let contenedor;

async function montar() {
  const router = createMemoryRouter(
    [
      {
        element: (
          <AuthProvider>
            <Outlet />
          </AuthProvider>
        ),
        children: [
          { path: '/registro', element: <Registro /> },
          { path: '/login', element: <p>Login</p> },
          { path: '/cursos', element: <p>Pantalla de estudiante</p> },
          { path: '/instructor/cursos', element: <p>Pantalla de instructor</p> },
        ],
      },
    ],
    { initialEntries: ['/registro'] },
  );
  await act(async () => {
    raiz.render(<RouterProvider router={router} />);
  });
  return router;
}

const campo = (nombre) => contenedor.querySelector(`#registro-${nombre}`);
const errorDe = (nombre) =>
  contenedor.querySelector(`#registro-${nombre}-error`)?.textContent ?? null;
const alerta = () => contenedor.querySelector('[role="alert"]')?.textContent ?? null;
const botonEnviar = () => contenedor.querySelector('button[type="submit"]');

async function llenar({
  nombre = '  Ana Prueba ',
  email = ' ana@prueba.test ',
  password = 'MiniAula2026!',
  rol = 'estudiante',
} = {}) {
  await escribir(campo('nombre'), nombre);
  await escribir(campo('email'), email);
  await escribir(campo('password'), password);
  await escribir(campo('rol'), rol);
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

describe('Registro', () => {
  it('muestra los campos con su etiqueta y solo los roles estudiante e instructor', async () => {
    await montar();

    for (const nombre of ['nombre', 'email', 'password', 'rol']) {
      expect(contenedor.querySelector(`label[for="registro-${nombre}"]`)).not.toBeNull();
    }
    const opciones = [...campo('rol').options].map((opcion) => opcion.value);
    expect(opciones).toEqual(['', 'estudiante', 'instructor']);
    expect(contenedor.querySelector('a[href="/login"]')).not.toBeNull();
  });

  it('con los campos vacíos marca los errores, enfoca el primero y no llama a la API', async () => {
    await montar();

    await pulsar(botonEnviar());

    expect(errorDe('nombre')).toBe('El nombre debe tener al menos 2 caracteres');
    expect(errorDe('email')).not.toBeNull();
    expect(errorDe('password')).toBe('La contraseña debe tener al menos 8 caracteres');
    expect(errorDe('rol')).toBe('Elige un rol');
    expect(campo('rol').getAttribute('aria-describedby')).toBe('registro-rol-error');
    expect(document.activeElement).toBe(campo('nombre'));
    expect(servidor.responder).not.toHaveBeenCalled();
  });

  it('rechaza una contraseña de más de 72 bytes aunque tenga menos de 72 caracteres', async () => {
    await montar();

    await llenar({ password: 'ñ'.repeat(37) });
    await pulsar(botonEnviar());

    expect(errorDe('password')).toBe('La contraseña es demasiado larga (máximo 72 bytes)');
    expect(servidor.responder).not.toHaveBeenCalled();
  });

  it('acepta una contraseña de exactamente 72 bytes', async () => {
    servidor.responder.mockResolvedValue({ status: 201, data: sesionDePrueba() });
    await montar();

    await llenar({ password: 'ñ'.repeat(36) });
    await pulsar(botonEnviar());

    expect(errorDe('password')).toBeNull();
    expect(servidor.responder).toHaveBeenCalledTimes(1);
  });

  it('crea la cuenta, inicia sesión directo y va a la pantalla de su rol', async () => {
    const sesion = sesionDePrueba();
    servidor.responder.mockResolvedValue({ status: 201, data: sesion });
    const router = await montar();

    await llenar();
    await pulsar(botonEnviar());

    const [config] = servidor.responder.mock.calls[0];
    expect(config.method).toBe('post');
    expect(config.url).toBe('/auth/register');
    expect(cuerpoDe(config)).toEqual({
      nombre: 'Ana Prueba',
      email: 'ana@prueba.test',
      password: 'MiniAula2026!',
      rol: 'estudiante',
    });
    expect(JSON.parse(localStorage.getItem(CLAVE_SESION))).toEqual(sesion);
    expect(router.state.location.pathname).toBe('/cursos');
  });

  it('un instructor recién registrado va a sus cursos', async () => {
    servidor.responder.mockResolvedValue({
      status: 201,
      data: sesionDePrueba({ usuario: usuarioDePrueba({ id: 2, rol: 'instructor' }) }),
    });
    const router = await montar();

    await llenar({ rol: 'instructor' });
    await pulsar(botonEnviar());

    expect(cuerpoDe(servidor.responder.mock.calls[0][0]).rol).toBe('instructor');
    expect(router.state.location.pathname).toBe('/instructor/cursos');
  });

  it('un 409 EMAIL_DUPLICADO se muestra en el campo email, enfocado, y no inicia sesión', async () => {
    servidor.responder.mockResolvedValue(
      respuestaDeError(409, 'EMAIL_DUPLICADO', 'Ya existe una cuenta con ese email'),
    );
    const router = await montar();

    await llenar();
    await pulsar(botonEnviar());

    expect(errorDe('email')).toBe('Ya existe una cuenta con ese email');
    expect(campo('email').getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(campo('email'));
    expect(alerta()).toBeNull();
    expect(localStorage.getItem(CLAVE_SESION)).toBeNull();
    expect(router.state.location.pathname).toBe('/registro');
    expect(botonEnviar().disabled).toBe(false);
  });

  it('un error de validación de la API se pinta en cada campo', async () => {
    servidor.responder.mockResolvedValue(
      respuestaDeError(400, 'VALIDACION', 'Datos inválidos', [
        { campo: 'nombre', mensaje: 'Nombre inválido' },
        { campo: 'password', mensaje: 'Contraseña inválida' },
      ]),
    );
    await montar();

    await llenar();
    await pulsar(botonEnviar());

    expect(errorDe('nombre')).toBe('Nombre inválido');
    expect(errorDe('password')).toBe('Contraseña inválida');
    expect(alerta()).toBeNull();
  });

  it('otro error de la API se muestra como mensaje general', async () => {
    servidor.responder.mockResolvedValue(
      respuestaDeError(500, 'ERROR_INTERNO', 'Error interno del servidor'),
    );
    await montar();

    await llenar();
    await pulsar(botonEnviar());

    expect(alerta()).toBe('Error interno del servidor');
  });
});
