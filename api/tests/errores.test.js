import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../src/errors/AppError.js';
import { errores } from '../src/middlewares/errores.js';
import { crearAppDePrueba } from './app-de-prueba.js';

function crearAppQueFalla() {
  const app = express();
  app.use((req, _res, next) => {
    req.log = { error: vi.fn() };
    next();
  });
  app.get('/sincrono', () => {
    throw new Error('detalle interno que no debe salir');
  });
  app.get('/asincrono', async () => {
    throw new Error('detalle interno que no debe salir');
  });
  app.get('/propio', () => {
    throw new AppError(404, 'NO_ENCONTRADO', 'Curso no encontrado');
  });
  app.use(errores);
  return app;
}

describe('ruta inexistente', () => {
  it.each(['get', 'post', 'delete'])('%s responde 404 NO_ENCONTRADO', async (metodo) => {
    const respuesta = await request(crearAppDePrueba())[metodo]('/api/no-existe');

    expect(respuesta.status).toBe(404);
    expect(respuesta.body).toEqual({
      error: { code: 'NO_ENCONTRADO', message: expect.any(String), details: null },
    });
  });
});

describe('JSON mal formado', () => {
  it('responde 400 JSON_INVALIDO y no 500', async () => {
    const respuesta = await request(crearAppDePrueba())
      .post('/api/cualquiera')
      .set('Content-Type', 'application/json')
      .send('{"titulo":');

    expect(respuesta.status).toBe(400);
    expect(respuesta.body).toEqual({
      error: { code: 'JSON_INVALIDO', message: expect.any(String), details: null },
    });
  });
});

describe('errores del cliente que detecta Express', () => {
  it('un cuerpo de más de 100 kB responde 413 y no 500', async () => {
    const respuesta = await request(crearAppDePrueba())
      .post('/api/cualquiera')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ texto: 'x'.repeat(150_000) }));

    expect(respuesta.status).toBe(413);
    expect(respuesta.body).toEqual({
      error: { code: 'CUERPO_DEMASIADO_GRANDE', message: expect.any(String), details: null },
    });
  });

  it('un charset no soportado responde 415 y no 500', async () => {
    const respuesta = await request(crearAppDePrueba())
      .post('/api/cualquiera')
      .set('Content-Type', 'application/json; charset=latin9')
      .send('{"titulo":"x"}');

    expect(respuesta.status).toBe(415);
    expect(respuesta.body).toEqual({
      error: { code: 'TIPO_NO_SOPORTADO', message: expect.any(String), details: null },
    });
  });
});

describe('error desconocido', () => {
  it.each(['/sincrono', '/asincrono'])(
    '%s responde 500 ERROR_INTERNO sin filtrar el detalle',
    async (ruta) => {
      const respuesta = await request(crearAppQueFalla()).get(ruta);

      expect(respuesta.status).toBe(500);
      expect(respuesta.body).toEqual({
        error: { code: 'ERROR_INTERNO', message: 'Error interno del servidor', details: null },
      });
      expect(respuesta.text).not.toContain('detalle interno');
      expect(respuesta.text).not.toContain('at ');
    },
  );
});

describe('AppError', () => {
  it('responde con su status, código y mensaje', async () => {
    const respuesta = await request(crearAppQueFalla()).get('/propio');

    expect(respuesta.status).toBe(404);
    expect(respuesta.body).toEqual({
      error: { code: 'NO_ENCONTRADO', message: 'Curso no encontrado', details: null },
    });
  });
});
