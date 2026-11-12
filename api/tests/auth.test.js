import bcrypt from 'bcrypt';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { verificarToken } from '../src/utils/token.js';
import { crearAppConBase } from './app-de-prueba.js';
import { crearUsuario } from './ayudantes/sesion.js';

const { app, config, modelos, cerrar } = crearAppConBase();

afterAll(cerrar);

const registroValido = {
  nombre: 'Ana Pérez',
  email: 'ana@miniaula.test',
  password: 'clave-segura-1',
  rol: 'estudiante',
};

const registrar = (cuerpo) => request(app).post('/api/auth/register').send(cuerpo);
const entrar = (cuerpo) => request(app).post('/api/auth/login').send(cuerpo);

function detallesDe(respuesta) {
  return respuesta.body.error.details.map(({ campo }) => campo);
}

describe('POST /api/auth/register', () => {
  it('crea la cuenta, responde 201 con la sesión iniciada y guarda un hash bcrypt', async () => {
    const respuesta = await registrar(registroValido);

    expect(respuesta.status).toBe(201);
    expect(Object.keys(respuesta.body).sort()).toEqual(['token', 'usuario']);
    expect(respuesta.body.usuario).toEqual({
      id: expect.any(Number),
      nombre: 'Ana Pérez',
      email: 'ana@miniaula.test',
      rol: 'estudiante',
      creadoEn: expect.stringMatching(/Z$/),
    });
    expect(verificarToken(respuesta.body.token, config.jwt)).toMatchObject({
      id: respuesta.body.usuario.id,
      rol: 'estudiante',
    });
    const guardado = await modelos.Usuario.scope('conPasswordHash').findByPk(
      respuesta.body.usuario.id,
    );
    expect(guardado.passwordHash).not.toBe(registroValido.password);
    expect(await bcrypt.compare(registroValido.password, guardado.passwordHash)).toBe(true);
  });

  it('guarda el email en minúsculas y sin espacios', async () => {
    const respuesta = await registrar({ ...registroValido, email: '  ANA@Miniaula.TEST ' });

    expect(respuesta.status).toBe(201);
    expect(respuesta.body.usuario.email).toBe('ana@miniaula.test');
  });

  it('acepta registrarse como instructor', async () => {
    const respuesta = await registrar({ ...registroValido, rol: 'instructor' });

    expect(respuesta.status).toBe(201);
    expect(respuesta.body.usuario.rol).toBe('instructor');
  });

  it('email repetido (aunque cambien las mayúsculas) → 409 EMAIL_DUPLICADO', async () => {
    await registrar(registroValido);

    const respuesta = await registrar({ ...registroValido, email: 'ANA@miniaula.test' });

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.error.code).toBe('EMAIL_DUPLICADO');
  });

  it.each([
    ['nombre de 1 letra', { nombre: 'A' }, 'nombre'],
    ['nombre de 81 letras', { nombre: 'A'.repeat(81) }, 'nombre'],
    ['email sin @', { email: 'ana.miniaula.test' }, 'email'],
    ['email de más de 254 caracteres', { email: `${'a'.repeat(250)}@x.co` }, 'email'],
    ['contraseña de 7 caracteres', { password: '1234567' }, 'password'],
    ['contraseña de 73 caracteres', { password: 'a'.repeat(73) }, 'password'],
    ['contraseña de 37 caracteres pero 73 bytes', { password: `${'ñ'.repeat(36)}A` }, 'password'],
    ['rol inexistente', { rol: 'admin' }, 'rol'],
  ])('%s → 400 con el campo señalado', async (_nombre, cambio, campo) => {
    const respuesta = await registrar({ ...registroValido, ...cambio });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.code).toBe('VALIDACION');
    expect(detallesDe(respuesta)).toEqual([campo]);
    expect(await modelos.Usuario.count()).toBe(0);
  });

  it('campo no permitido → 400 y no se crea nada', async () => {
    const respuesta = await registrar({ ...registroValido, id: 99, passwordHash: 'x' });

    expect(respuesta.status).toBe(400);
    expect(detallesDe(respuesta).sort()).toEqual(['id', 'passwordHash']);
    expect(await modelos.Usuario.count()).toBe(0);
  });

  it('faltan campos → 400 por cada uno', async () => {
    const respuesta = await registrar({});

    expect(respuesta.status).toBe(400);
    expect(detallesDe(respuesta).sort()).toEqual(['email', 'nombre', 'password', 'rol']);
  });
});

describe('POST /api/auth/login', () => {
  it('devuelve un JWT con sub y rol del usuario, y el usuario sin hash', async () => {
    const usuario = await crearUsuario(modelos, {
      rol: 'instructor',
      email: 'luis@miniaula.test',
      password: 'otra-clave-1',
    });

    const respuesta = await entrar({ email: 'LUIS@miniaula.test', password: 'otra-clave-1' });

    expect(respuesta.status).toBe(200);
    expect(Object.keys(respuesta.body).sort()).toEqual(['token', 'usuario']);
    expect(respuesta.body.usuario).toEqual({
      id: usuario.id,
      nombre: usuario.nombre,
      email: 'luis@miniaula.test',
      rol: 'instructor',
      creadoEn: expect.stringMatching(/Z$/),
    });
    expect(verificarToken(respuesta.body.token, config.jwt)).toMatchObject({
      id: usuario.id,
      rol: 'instructor',
    });
  });

  it('el token del login sirve en una ruta protegida', async () => {
    await crearUsuario(modelos, { rol: 'instructor', email: 'luis@miniaula.test' });
    const { body } = await entrar({ email: 'luis@miniaula.test', password: 'clave-de-prueba' });

    const respuesta = await request(app)
      .get('/api/instructor/cursos')
      .set('Authorization', `Bearer ${body.token}`);

    expect(respuesta.status).toBe(200);
  });

  it('contraseña incorrecta y email inexistente dan la misma respuesta 401', async () => {
    await crearUsuario(modelos, { email: 'ana@miniaula.test' });

    const claveMala = await entrar({ email: 'ana@miniaula.test', password: 'incorrecta' });
    const sinCuenta = await entrar({ email: 'nadie@miniaula.test', password: 'incorrecta' });

    expect(claveMala.status).toBe(401);
    expect(claveMala.body).toEqual({
      error: { code: 'CREDENCIALES_INVALIDAS', message: expect.any(String), details: null },
    });
    expect(sinCuenta.status).toBe(401);
    expect(sinCuenta.body).toEqual(claveMala.body);
  });

  it.each([
    ['sin contraseña', { email: 'ana@miniaula.test' }, ['password']],
    ['contraseña vacía', { email: 'ana@miniaula.test', password: '' }, ['password']],
    [
      'contraseña de 37 caracteres pero 73 bytes',
      { email: 'ana@miniaula.test', password: `${'ñ'.repeat(36)}A` },
      ['password'],
    ],
    ['sin email', { password: 'x' }, ['email']],
    ['campo no permitido', { email: 'a@b.co', password: 'x', rol: 'instructor' }, ['rol']],
  ])('%s → 400', async (_nombre, cuerpo, campos) => {
    const respuesta = await entrar(cuerpo);

    expect(respuesta.status).toBe(400);
    expect(detallesDe(respuesta)).toEqual(campos);
  });
});
