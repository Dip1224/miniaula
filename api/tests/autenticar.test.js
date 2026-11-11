import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { cargarConfig } from '../src/config/index.js';
import { crearConexion } from '../src/db/sequelize.js';
import { autenticar } from '../src/middlewares/autenticar.js';
import { errores } from '../src/middlewares/errores.js';
import { requerirRol } from '../src/middlewares/requerirRol.js';
import { firmarToken } from '../src/utils/token.js';
import { envDePrueba } from './app-de-prueba.js';

const config = cargarConfig(envDePrueba);
const { sequelize, modelos } = crearConexion(process.env.DATABASE_URL);
const { Usuario } = modelos;

beforeAll(async () => {
  await sequelize.authenticate();
});

afterAll(async () => {
  await sequelize.close();
});

function crearApp() {
  const app = express();
  app.use((req, _res, next) => {
    req.log = { error: vi.fn() };
    next();
  });
  const conSesion = autenticar({ config, modelos });
  app.get('/privado', conSesion, (req, res) => res.json(req.usuario));
  app.get('/instructor', conSesion, requerirRol('instructor'), (req, res) => res.json(req.usuario));
  app.get('/sin-autenticar', requerirRol('instructor'), (_req, res) => res.json({ ok: true }));
  app.use(errores);
  return app;
}

function crearUsuario({ rol = 'estudiante', email = 'ana@miniaula.test', id } = {}) {
  return Usuario.create({ id, nombre: 'Ana', email, passwordHash: 'hash', rol });
}

function pedir(ruta, cabecera) {
  const peticion = request(crearApp()).get(ruta);
  return cabecera === undefined ? peticion : peticion.set('Authorization', cabecera);
}

function esperarError(respuesta, status, code) {
  expect(respuesta.status).toBe(status);
  expect(respuesta.body).toEqual({ error: { code, message: expect.any(String), details: null } });
}

describe('autenticar', () => {
  it('sin cabecera responde 401 NO_AUTENTICADO', async () => {
    esperarError(await pedir('/privado'), 401, 'NO_AUTENTICADO');
  });

  it.each(['Basic abc', 'Bearer', 'Bearer ', 'abc'])(
    'con la cabecera %j responde 401 NO_AUTENTICADO',
    async (cabecera) => {
      esperarError(await pedir('/privado', cabecera), 401, 'NO_AUTENTICADO');
    },
  );

  it('con un token firmado con otro secreto responde 401 TOKEN_INVALIDO', async () => {
    const usuario = await crearUsuario();
    const token = jwt.sign({ sub: String(usuario.id), rol: 'estudiante' }, 'y'.repeat(32));

    esperarError(await pedir('/privado', `Bearer ${token}`), 401, 'TOKEN_INVALIDO');
  });

  it('con un token vencido responde 401 TOKEN_INVALIDO', async () => {
    const usuario = await crearUsuario();
    const pasado = Math.floor(Date.now() / 1000) - 10;
    const token = jwt.sign(
      { sub: String(usuario.id), rol: 'estudiante', iat: pasado - 60, exp: pasado },
      config.jwt.secreto,
    );

    esperarError(await pedir('/privado', `Bearer ${token}`), 401, 'TOKEN_INVALIDO');
  });

  it('con un token de un usuario borrado responde 401 NO_AUTENTICADO', async () => {
    const usuario = await crearUsuario();
    const token = firmarToken(usuario, config.jwt);
    await usuario.destroy();

    esperarError(await pedir('/privado', `Bearer ${token}`), 401, 'NO_AUTENTICADO');
  });

  it('rechaza el token de otra persona que tuvo el mismo id antes de re-sembrar', async () => {
    const anterior = await crearUsuario({ email: 'vieja@miniaula.test' });
    const haceUnMinuto = Math.floor(Date.now() / 1000) - 60;
    const tokenViejo = jwt.sign(
      { sub: String(anterior.id), rol: 'estudiante', iat: haceUnMinuto },
      config.jwt.secreto,
      { expiresIn: '1d' },
    );
    await anterior.destroy();
    await crearUsuario({ id: anterior.id, rol: 'instructor', email: 'nueva@miniaula.test' });

    esperarError(await pedir('/instructor', `Bearer ${tokenViejo}`), 401, 'TOKEN_INVALIDO');
  });

  it('acepta un token emitido en el mismo segundo en que se creó el usuario', async () => {
    const usuario = await crearUsuario();
    const token = firmarToken(usuario, config.jwt);

    const respuesta = await pedir('/privado', `Bearer ${token}`);

    expect(respuesta.status).toBe(200);
  });

  it('usa el rol de la base, no el del token', async () => {
    const usuario = await crearUsuario({ rol: 'estudiante' });
    const token = firmarToken({ id: usuario.id, rol: 'instructor' }, config.jwt);

    const respuesta = await pedir('/privado', `Bearer ${token}`);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({ id: usuario.id, rol: 'estudiante' });
  });

  it('con un token válido deja el id como número y el rol', async () => {
    const usuario = await crearUsuario({ rol: 'instructor' });
    const token = firmarToken(usuario, config.jwt);

    const respuesta = await pedir('/privado', `bearer ${token}`);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({ id: usuario.id, rol: 'instructor' });
  });
});

describe('requerirRol', () => {
  it('un estudiante en una ruta de instructor recibe 403 SIN_PERMISO', async () => {
    const usuario = await crearUsuario({ rol: 'estudiante' });
    const token = firmarToken(usuario, config.jwt);

    esperarError(await pedir('/instructor', `Bearer ${token}`), 403, 'SIN_PERMISO');
  });

  it('un instructor pasa', async () => {
    const usuario = await crearUsuario({ rol: 'instructor' });
    const token = firmarToken(usuario, config.jwt);

    const respuesta = await pedir('/instructor', `Bearer ${token}`);

    expect(respuesta.status).toBe(200);
  });

  it('sin autenticar antes responde 401 NO_AUTENTICADO', async () => {
    esperarError(await pedir('/sin-autenticar'), 401, 'NO_AUTENTICADO');
  });

  it.each([[[]], [['admin']], [['instructor', 'admin']]])(
    'lanza al crearse con los roles %j',
    (roles) => {
      expect(() => requerirRol(...roles)).toThrow(/rol/i);
    },
  );
});
