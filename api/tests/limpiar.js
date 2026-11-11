import pg from 'pg';
import { afterAll, beforeEach } from 'vitest';

const url = process.env.DATABASE_URL;

if (!new URL(url).pathname.endsWith('_test')) {
  throw new Error('La limpieza entre tests solo corre sobre una base que termine en _test');
}

const cliente = new pg.Client({ connectionString: url });
await cliente.connect();

beforeEach(async () => {
  const { rows } = await cliente.query(
    "SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> 'SequelizeMeta'",
  );
  if (rows.length === 0) {
    return;
  }
  const tablas = rows.map(({ tablename }) => `"${tablename.replaceAll('"', '""')}"`).join(', ');
  await cliente.query(`TRUNCATE ${tablas} RESTART IDENTITY CASCADE`);
});

afterAll(async () => {
  await cliente.end();
});
