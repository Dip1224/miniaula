import bcrypt from 'bcrypt';
import express from 'express';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { crearApp } from '../src/app.js';
import { cargarConfig } from '../src/config/index.js';
import { autenticar } from '../src/middlewares/autenticar.js';
import { errores } from '../src/middlewares/errores.js';
import { crearAppConBase, envDePrueba } from './app-de-prueba.js';
import { cabeceraDe, crearUsuario } from './ayudantes/sesion.js';

const { app, config, modelos, cerrar } = crearAppConBase();

afterAll(async () => {
  await cerrar();
});

describe('crearApp', () => {
  it('sin modelos lanza al crearse', () => {
    expect(() => crearApp(cargarConfig(envDePrueba))).toThrow(/modelos/);
  });

  it('con base responde la salud', async () => {
    const respuesta = await request(app).get('/api/health');

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({ status: 'ok' });
  });
});

describe('ayudantes de sesión', () => {
  it('crearUsuario deja al usuario en la base con su contraseña hasheada', async () => {
    const usuario = await crearUsuario(modelos, { rol: 'instructor', password: 'secreta-123' });
    const guardado = await modelos.Usuario.scope('conPasswordHash').findByPk(usuario.id);

    expect(guardado.rol).toBe('instructor');
    expect(await bcrypt.compare('secreta-123', guardado.passwordHash)).toBe(true);
  });

  it('cabeceraDe genera un token que autenticar acepta', async () => {
    const usuario = await crearUsuario(modelos);
    const appMinima = express();
    appMinima.get('/yo', autenticar({ config, modelos }), (req, res) => res.json(req.usuario));
    appMinima.use(errores);

    const respuesta = await request(appMinima).get('/yo').set(cabeceraDe(usuario, config));

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({ id: usuario.id, rol: 'estudiante' });
  });
});
