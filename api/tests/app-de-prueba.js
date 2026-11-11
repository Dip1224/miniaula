import { crearApp } from '../src/app.js';
import { cargarConfig } from '../src/config/index.js';
import { crearConexion } from '../src/db/sequelize.js';

export const envDePrueba = Object.freeze({
  NODE_ENV: 'test',
  DATABASE_URL: 'postgres://usuario:clave@localhost:55432/miniaula_test',
  JWT_SECRET: 'x'.repeat(32),
  CORS_ORIGIN: 'http://localhost:5173',
  LOG_LEVEL: 'silent',
});

export function crearAppDePrueba() {
  const config = cargarConfig(envDePrueba);
  const { modelos } = crearConexion(config.baseDatosUrl);
  return crearApp(config, { modelos });
}

export function crearAppConBase() {
  const config = cargarConfig({ ...envDePrueba, DATABASE_URL: process.env.DATABASE_URL });
  const { sequelize, modelos } = crearConexion(config.baseDatosUrl);
  const app = crearApp(config, { modelos });
  return { app, config, modelos, cerrar: () => sequelize.close() };
}
