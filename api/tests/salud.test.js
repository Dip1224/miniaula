import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearAppDePrueba } from './app-de-prueba.js';

describe('GET /api/health', () => {
  it('responde 200 con status ok', async () => {
    const respuesta = await request(crearAppDePrueba()).get('/api/health');

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({ status: 'roto-a-proposito' });
  });
});
