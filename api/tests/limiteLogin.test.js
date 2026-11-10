import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { errores } from '../src/middlewares/errores.js';
import { crearLimiteLogin } from '../src/middlewares/limiteLogin.js';
import { crearAppDePrueba } from './app-de-prueba.js';

function intentarLogin(app) {
  return request(app).post('/api/auth/login').send({});
}

async function agotarIntentos(app, cantidad = 10) {
  const estados = [];
  for (let i = 0; i < cantidad; i += 1) {
    estados.push((await intentarLogin(app)).status);
  }
  return estados;
}

function crearAppQueResponde(status) {
  const app = express();
  app.use((req, _res, next) => {
    req.log = { error: vi.fn() };
    next();
  });
  app.use('/login', crearLimiteLogin());
  app.post('/login', (_req, res) => res.status(status).json({ ok: status < 400 }));
  app.use(errores);
  return app;
}

describe('límite de intentos del login', () => {
  it('el intento 11 después de 10 fallidos responde 429 DEMASIADOS_INTENTOS', async () => {
    const app = crearAppDePrueba();

    const estados = await agotarIntentos(app);
    const respuesta = await intentarLogin(app);

    expect(estados.every((status) => status >= 400 && status !== 429)).toBe(true);
    expect(respuesta.status).toBe(429);
    expect(respuesta.body).toEqual({
      error: { code: 'DEMASIADOS_INTENTOS', message: expect.any(String), details: null },
    });
    expect(respuesta.headers.ratelimit).toBeDefined();
    expect(respuesta.headers['x-ratelimit-limit']).toBeUndefined();
  });

  it('no limita otras rutas', async () => {
    const app = crearAppDePrueba();
    await agotarIntentos(app, 11);

    const respuesta = await request(app).get('/api/health');

    expect(respuesta.status).toBe(200);
  });

  it('los intentos exitosos no cuentan', async () => {
    const app = crearAppQueResponde(200);

    const estados = [];
    for (let i = 0; i < 15; i += 1) {
      estados.push((await request(app).post('/login')).status);
    }

    expect(estados).toEqual(Array(15).fill(200));
  });

  it('dos apps no comparten el contador', async () => {
    const primera = crearAppDePrueba();
    await agotarIntentos(primera, 11);

    const respuesta = await intentarLogin(crearAppDePrueba());

    expect(respuesta.status).not.toBe(429);
  });
});
