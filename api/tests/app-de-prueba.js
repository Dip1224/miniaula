import { crearApp } from '../src/app.js';
import { cargarConfig } from '../src/config/index.js';

export const envDePrueba = Object.freeze({
  NODE_ENV: 'test',
  DATABASE_URL: 'postgres://usuario:clave@localhost:55432/miniaula_test',
  JWT_SECRET: 'x'.repeat(32),
  CORS_ORIGIN: 'http://localhost:5173',
  LOG_LEVEL: 'silent',
});

export function crearAppDePrueba() {
  return crearApp(cargarConfig(envDePrueba));
}
