import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { defineConfig } from 'vitest/config';
import { validarDestinoPruebas } from './tests/destino.js';

function leerArchivoEnv(ruta) {
  return existsSync(ruta) ? parseEnv(readFileSync(ruta, 'utf8')) : {};
}

const env = { ...leerArchivoEnv('.env'), ...process.env };

const urlPruebas = validarDestinoPruebas({
  urlDesarrollo: env.DATABASE_URL,
  urlPruebas: env.DATABASE_URL_TEST,
});

const entornoDeTests = {
  NODE_ENV: 'test',
  LOG_LEVEL: 'silent',
  DATABASE_URL: urlPruebas,
};

Object.assign(process.env, entornoDeTests);

export default defineConfig({
  test: {
    env: entornoDeTests,
    globalSetup: ['./tests/preparar.js'],
    setupFiles: ['./tests/limpiar.js'],
    fileParallelism: false,
  },
});
