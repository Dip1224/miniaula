import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { comandoDeMigraciones } from './preparar.js';

const RAIZ_API = fileURLToPath(new URL('..', import.meta.url));

describe('comandoDeMigraciones', () => {
  it('ejecuta Node directamente, sin npm ni shell, para que funcione igual en Windows', () => {
    const { archivo } = comandoDeMigraciones();

    expect(archivo).toBe(process.execPath);
  });

  it('corre en la carpeta de la API, sin depender de dónde se lanzaron los tests', () => {
    const { opciones } = comandoDeMigraciones();

    expect(path.resolve(opciones.cwd)).toBe(path.resolve(RAIZ_API));
    expect(opciones.shell).toBeUndefined();
  });

  it('usa los mismos argumentos que el script db:migrate', () => {
    const { argumentos } = comandoDeMigraciones();

    expect(argumentos).toContain('db:migrate');
    const configuracion = argumentos[argumentos.indexOf('--config') + 1];
    expect(configuracion).toBe('src/config/database.cjs');
    const cli = argumentos.find((argumento) => argumento.includes('sequelize-cli'));
    expect(existsSync(path.join(RAIZ_API, cli))).toBe(true);
    expect(existsSync(path.join(RAIZ_API, configuracion))).toBe(true);
  });
});
