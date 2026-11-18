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
import Perfil from './Perfil.jsx';

vi.mock('../services/api.js', async () => {
  const { crearApiDePrueba } = await import('../pruebas/apiDePrueba.js');
  return { api: crearApiDePrueba() };
});

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let raiz;
let contenedor;
let sesion;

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
          { path: '/perfil', element: <Perfil /> },
          { path: '/login', element: <p>Login</p> },
        ],
      },
    ],
    { initialEntries: ['/perfil'] },
  );
  await act(async () => {
    raiz.render(<RouterProvider router={router} />);
  });
  return router;
}

const campo = (nombre) => contenedor.querySelector(`#perfil-${nombre}`);
const errorDe = (nombre) =>
  contenedor.querySelector(`#perfil-${nombre}-error`)?.textContent ?? null;
const alerta = () => contenedor.querySelector('[role="alert"]')?.textContent ?? null;
const estado = () => contenedor.querySelector('[role="status"]')?.textContent ?? null;
const botonEnviar = () => contenedor.querySelector('button[type="submit"]');
const guardada = () => JSON.parse(localStorage.getItem(CLAVE_SESION));

beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  sesion = sesionDePrueba();
  localStorage.setItem(CLAVE_SESION, JSON.stringify(sesion));
  contenedor = document.createElement('div');
  document.body.append(contenedor);
  raiz = createRoot(contenedor);
});

afterEach(() => {
  act(() => raiz.unmount());
  contenedor.remove();
});

describe('Perfil', () => {
  it('muestra el nombre actual, el email y el rol de solo lectura', async () => {
    await montar();

    expect(campo('nombre').value).toBe('Ana Prueba');
    expect(contenedor.textContent).toContain('ana@prueba.test · Estudiante');
    expect(contenedor.querySelector('input[type="email"]')).toBeNull();
    expect(campo('passwordActual').type).toBe('password');
    expect(campo('passwordNueva').type).toBe('password');
  });

  it('el nombre es obligatorio', async () => {
    await montar();

    await escribir(campo('nombre'), ' ');
    await pulsar(botonEnviar());

    expect(errorDe('nombre')).toBe('El nombre debe tener al menos 2 caracteres');
    expect(document.activeElement).toBe(campo('nombre'));
    expect(servidor.responder).not.toHaveBeenCalled();
  });

  it('guarda solo el nombre sin pedir contraseña y actualiza la sesión guardada', async () => {
    const usuario = usuarioDePrueba({ nombre: 'Ana Nueva' });
    servidor.responder.mockResolvedValue({ data: usuario });
    await montar();

    await escribir(campo('nombre'), '  Ana Nueva ');
    await pulsar(botonEnviar());

    const [config] = servidor.responder.mock.calls[0];
    expect(config.method).toBe('put');
    expect(config.url).toBe('/users/me');
    expect(cuerpoDe(config)).toEqual({ nombre: 'Ana Nueva' });
    expect(estado()).toBe('Perfil actualizado.');
    expect(alerta()).toBeNull();
    expect(campo('nombre').value).toBe('Ana Nueva');
    expect(guardada().usuario.nombre).toBe('Ana Nueva');
    expect(guardada().token).toBe(sesion.token);
  });

  it('pide la contraseña actual solo si hay contraseña nueva', async () => {
    await montar();

    await escribir(campo('passwordNueva'), 'NuevaClave123');
    await pulsar(botonEnviar());

    expect(errorDe('passwordActual')).toBe('Ingresa tu contraseña actual para cambiarla');
    expect(errorDe('passwordNueva')).toBeNull();
    expect(document.activeElement).toBe(campo('passwordActual'));
    expect(servidor.responder).not.toHaveBeenCalled();
  });

  it('rechaza una contraseña nueva de más de 72 bytes', async () => {
    await montar();

    await escribir(campo('passwordActual'), 'MiniAula2026!');
    await escribir(campo('passwordNueva'), 'ñ'.repeat(37));
    await pulsar(botonEnviar());

    expect(errorDe('passwordNueva')).toBe('La contraseña es demasiado larga (máximo 72 bytes)');
    expect(servidor.responder).not.toHaveBeenCalled();
  });

  it('cambia la contraseña con la actual y vacía los campos de contraseña', async () => {
    servidor.responder.mockResolvedValue({ data: usuarioDePrueba() });
    await montar();

    await escribir(campo('passwordActual'), 'MiniAula2026!');
    await escribir(campo('passwordNueva'), 'NuevaClave123');
    await pulsar(botonEnviar());

    expect(cuerpoDe(servidor.responder.mock.calls[0][0])).toEqual({
      nombre: 'Ana Prueba',
      passwordActual: 'MiniAula2026!',
      passwordNueva: 'NuevaClave123',
    });
    expect(estado()).toBe('Perfil actualizado.');
    expect(campo('passwordActual').value).toBe('');
    expect(campo('passwordNueva').value).toBe('');
  });

  it('un 422 PASSWORD_ACTUAL_INCORRECTA se muestra en ese campo y no cierra la sesión', async () => {
    servidor.responder.mockResolvedValue(
      respuestaDeError(422, 'PASSWORD_ACTUAL_INCORRECTA', 'La contraseña actual no es correcta'),
    );
    const router = await montar();

    await escribir(campo('passwordActual'), 'incorrecta');
    await escribir(campo('passwordNueva'), 'NuevaClave123');
    await pulsar(botonEnviar());

    expect(errorDe('passwordActual')).toBe('La contraseña actual no es correcta');
    expect(campo('passwordActual').getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(campo('passwordActual'));
    expect(alerta()).toBeNull();
    expect(estado()).toBeNull();
    expect(guardada()).toEqual(sesion);
    expect(router.state.location.pathname).toBe('/perfil');
    expect(botonEnviar().disabled).toBe(false);
  });

  it('otro error de la API se muestra como mensaje general', async () => {
    servidor.responder.mockRejectedValue(new Error('Network Error'));
    await montar();

    await pulsar(botonEnviar());

    expect(alerta()).toBe('No se pudo conectar con el servidor');
    expect(estado()).toBeNull();
  });
});
