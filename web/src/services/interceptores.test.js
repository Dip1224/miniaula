import axios, { AxiosError } from 'axios';
import { describe, expect, it, vi } from 'vitest';
import { debeCerrarSesion, esRutaDeLogin, instalarInterceptores } from './interceptores.js';

describe('esRutaDeLogin', () => {
  it.each(['/auth/login', 'auth/login', 'http://localhost:3000/api/auth/login?x=1'])(
    '%s es el login',
    (url) => {
      expect(esRutaDeLogin(url)).toBe(true);
    },
  );

  it.each(['/users/me', '/auth/register', '/auth/login-extra', undefined])(
    '%s no es el login',
    (url) => {
      expect(esRutaDeLogin(url)).toBe(false);
    },
  );
});

describe('debeCerrarSesion', () => {
  it('un 401 con el mismo token de la sesión actual cierra', () => {
    expect(
      debeCerrarSesion({ status: 401, url: '/users/me', tokenEnviado: 'T1', tokenActual: 'T1' }),
    ).toBe(true);
  });

  it.each(['/auth/login', 'auth/login', 'http://localhost:3000/api/auth/login?x=1'])(
    'un 401 de %s no cierra',
    (url) => {
      expect(debeCerrarSesion({ status: 401, url, tokenEnviado: null, tokenActual: null })).toBe(
        false,
      );
    },
  );

  it('un 401 tardío del token viejo no cierra una sesión nueva', () => {
    expect(
      debeCerrarSesion({ status: 401, url: '/users/me', tokenEnviado: 'T1', tokenActual: 'T2' }),
    ).toBe(false);
  });

  it('un 401 con token enviado y sin sesión actual cierra', () => {
    expect(
      debeCerrarSesion({ status: 401, url: '/users/me', tokenEnviado: 'T1', tokenActual: null }),
    ).toBe(true);
  });

  it.each([403, 500, undefined])('un %s no cierra', (status) => {
    expect(
      debeCerrarSesion({ status, url: '/users/me', tokenEnviado: 'T1', tokenActual: 'T1' }),
    ).toBe(false);
  });
});

function crearInstancia({ status = 200, sesion = null, descartada = false } = {}) {
  const enviadas = [];
  const instancia = axios.create({
    baseURL: 'http://localhost:3000/api',
    adapter: async (config) => {
      enviadas.push(config);
      const respuesta = { data: {}, status, statusText: '', headers: {}, config };
      if (status >= 400) {
        throw new AxiosError('Error', 'ERR_BAD_REQUEST', config, null, respuesta);
      }
      return respuesta;
    },
  });
  const dependencias = {
    revisarSesion: vi.fn(() => ({ sesion, descartada })),
    leerSesion: vi.fn(() => sesion),
    borrarSesion: vi.fn(),
    notificarCierre: vi.fn(),
  };
  instalarInterceptores(instancia, dependencias);
  return { instancia, enviadas, dependencias };
}

const sesion = { token: 'T1', usuario: { id: 1 } };

describe('instalarInterceptores', () => {
  it('con sesión, la petición sale con Authorization', async () => {
    const { instancia, enviadas } = crearInstancia({ sesion });

    await instancia.get('/users/me');

    expect(enviadas[0].headers.Authorization).toBe('Bearer T1');
  });

  it('sin sesión, la petición sale sin Authorization', async () => {
    const { instancia, enviadas } = crearInstancia();

    await instancia.get('/cursos');

    expect(enviadas[0].headers.Authorization).toBeUndefined();
  });

  it('un 401 borra la sesión, avisa el cierre y rechaza con el error original', async () => {
    const { instancia, dependencias } = crearInstancia({ status: 401, sesion });

    await expect(instancia.get('/users/me')).rejects.toMatchObject({ response: { status: 401 } });
    expect(dependencias.borrarSesion).toHaveBeenCalledTimes(1);
    expect(dependencias.notificarCierre).toHaveBeenCalledTimes(1);
  });

  it('un 401 del login no cierra la sesión', async () => {
    const { instancia, dependencias } = crearInstancia({ status: 401 });

    await expect(instancia.post('/auth/login', {})).rejects.toMatchObject({
      response: { status: 401 },
    });
    expect(dependencias.borrarSesion).not.toHaveBeenCalled();
    expect(dependencias.notificarCierre).not.toHaveBeenCalled();
  });

  it('una sesión vencida en el almacén avisa el cierre aunque la petición sea pública', async () => {
    const { instancia, dependencias, enviadas } = crearInstancia({ descartada: true });

    await instancia.get('/cursos');

    expect(dependencias.notificarCierre).toHaveBeenCalledTimes(1);
    expect(enviadas[0].headers.Authorization).toBeUndefined();
  });
});
