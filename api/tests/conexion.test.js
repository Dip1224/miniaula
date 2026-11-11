import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const cliente = new pg.Client({ connectionString: process.env.DATABASE_URL });

async function contarFilas() {
  const { rows } = await cliente.query('SELECT count(*)::int AS total FROM prueba_limpieza');
  return rows[0].total;
}

beforeAll(async () => {
  await cliente.connect();
  await cliente.query('CREATE TABLE IF NOT EXISTS prueba_limpieza (id serial PRIMARY KEY)');
});

afterAll(async () => {
  await cliente.query('DROP TABLE IF EXISTS prueba_limpieza');
  await cliente.end();
});

describe('base de pruebas', () => {
  it('los tests se conectan a una base que termina en _test', async () => {
    const { rows } = await cliente.query('SELECT current_database() AS base');

    expect(rows[0].base).toMatch(/_test$/);
  });

  it('la primera inserción deja una fila', async () => {
    await cliente.query('INSERT INTO prueba_limpieza DEFAULT VALUES');

    expect(await contarFilas()).toBe(1);
  });

  it('cada test empieza con las tablas vacías', async () => {
    await cliente.query('INSERT INTO prueba_limpieza DEFAULT VALUES');

    expect(await contarFilas()).toBe(1);
  });
});
