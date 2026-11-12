import bcrypt from 'bcrypt';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { crearAppConBase } from './app-de-prueba.js';
import { cabeceraDe, crearUsuario } from './ayudantes/sesion.js';

const { app, config, modelos, cerrar } = crearAppConBase();

afterAll(cerrar);

function detallesDe(respuesta) {
  return respuesta.body.error.details.map(({ campo }) => campo);
}

describe('GET /api/users/me', () => {
  it('sin token → 401', async () => {
    const respuesta = await request(app).get('/api/users/me');

    expect(respuesta.status).toBe(401);
  });

  it('devuelve el perfil propio sin el hash', async () => {
    const yo = await crearUsuario(modelos, { rol: 'instructor', email: 'ana@miniaula.test' });

    const respuesta = await request(app).get('/api/users/me').set(cabeceraDe(yo, config));

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({
      id: yo.id,
      nombre: yo.nombre,
      email: 'ana@miniaula.test',
      rol: 'instructor',
      creadoEn: expect.stringMatching(/Z$/),
    });
  });
});

describe('PUT /api/users/me', () => {
  it('sin token → 401', async () => {
    const respuesta = await request(app).put('/api/users/me').send({ nombre: 'Otro Nombre' });

    expect(respuesta.status).toBe(401);
  });

  it('cambia el nombre sin tocar email, rol ni contraseña', async () => {
    const yo = await crearUsuario(modelos, { email: 'ana@miniaula.test' });

    const respuesta = await request(app)
      .put('/api/users/me')
      .set(cabeceraDe(yo, config))
      .send({ nombre: '  Ana Actualizada  ' });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toMatchObject({
      id: yo.id,
      nombre: 'Ana Actualizada',
      email: 'ana@miniaula.test',
    });
    const guardado = await modelos.Usuario.scope('conPasswordHash').findByPk(yo.id);
    expect(await bcrypt.compare('clave-de-prueba', guardado.passwordHash)).toBe(true);
  });

  it('cambia la contraseña cuando la actual es correcta', async () => {
    const yo = await crearUsuario(modelos, {
      email: 'ana@miniaula.test',
      password: 'clave-vieja-1',
    });

    const respuesta = await request(app)
      .put('/api/users/me')
      .set(cabeceraDe(yo, config))
      .send({ nombre: yo.nombre, passwordActual: 'clave-vieja-1', passwordNueva: 'clave-nueva-1' });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.nombre).toBe(yo.nombre);
    const entrar = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ana@miniaula.test', password: 'clave-nueva-1' });
    expect(entrar.status).toBe(200);
  });

  it('contraseña actual incorrecta → 422 PASSWORD_ACTUAL_INCORRECTA y no cambia nada', async () => {
    const yo = await crearUsuario(modelos, {
      email: 'ana@miniaula.test',
      password: 'clave-vieja-1',
    });

    const respuesta = await request(app)
      .put('/api/users/me')
      .set(cabeceraDe(yo, config))
      .send({ nombre: yo.nombre, passwordActual: 'incorrecta', passwordNueva: 'clave-nueva-1' });

    expect(respuesta.status).toBe(422);
    expect(respuesta.body.error.code).toBe('PASSWORD_ACTUAL_INCORRECTA');
    const entrar = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ana@miniaula.test', password: 'clave-vieja-1' });
    expect(entrar.status).toBe(200);
  });

  it('passwordNueva sin passwordActual → 400 señalando passwordActual', async () => {
    const yo = await crearUsuario(modelos);

    const respuesta = await request(app)
      .put('/api/users/me')
      .set(cabeceraDe(yo, config))
      .send({ nombre: yo.nombre, passwordNueva: 'clave-nueva-1' });

    expect(respuesta.status).toBe(400);
    expect(detallesDe(respuesta)).toEqual(['passwordActual']);
  });

  it('falta nombre → 400 señalando nombre', async () => {
    const yo = await crearUsuario(modelos);

    const respuesta = await request(app).put('/api/users/me').set(cabeceraDe(yo, config)).send({});

    expect(respuesta.status).toBe(400);
    expect(detallesDe(respuesta)).toEqual(['nombre']);
  });

  it('passwordNueva de 37 caracteres pero 73 bytes → 400 señalando passwordNueva', async () => {
    const yo = await crearUsuario(modelos, {
      email: 'ana@miniaula.test',
      password: 'clave-vieja-1',
    });

    const respuesta = await request(app)
      .put('/api/users/me')
      .set(cabeceraDe(yo, config))
      .send({
        nombre: yo.nombre,
        passwordActual: 'clave-vieja-1',
        passwordNueva: `${'ñ'.repeat(36)}A`,
      });

    expect(respuesta.status).toBe(400);
    expect(detallesDe(respuesta)).toEqual(['passwordNueva']);
  });

  it.each([
    ['email', { email: 'otro@miniaula.test' }],
    ['rol', { rol: 'instructor' }],
    ['id', { id: 99 }],
  ])('campo no permitido (%s) → 400 y no cambia nada', async (campo, cambio) => {
    const yo = await crearUsuario(modelos, { email: 'ana@miniaula.test' });

    const respuesta = await request(app)
      .put('/api/users/me')
      .set(cabeceraDe(yo, config))
      .send({ nombre: 'Ana Nueva', ...cambio });

    expect(respuesta.status).toBe(400);
    expect(detallesDe(respuesta)).toEqual([campo]);
  });
});
