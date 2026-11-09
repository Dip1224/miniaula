import { execFileSync } from 'node:child_process';
import pg from 'pg';

async function crearBaseSiFalta(urlPruebas) {
  const url = new URL(urlPruebas);
  const nombre = decodeURIComponent(url.pathname.slice(1));
  url.pathname = '/postgres';

  const cliente = new pg.Client({ connectionString: url.toString() });
  await cliente.connect();
  try {
    const { rowCount } = await cliente.query('SELECT 1 FROM pg_database WHERE datname = $1', [
      nombre,
    ]);
    if (rowCount === 0) {
      await cliente.query(`CREATE DATABASE "${nombre.replaceAll('"', '""')}"`);
    }
  } finally {
    await cliente.end();
  }
}

function aplicarMigraciones() {
  try {
    execFileSync('npm', ['run', '--silent', 'db:migrate'], { env: process.env, stdio: 'pipe' });
  } catch (error) {
    throw new Error(
      `No se pudieron aplicar las migraciones en la base de pruebas:\n${error.stdout}`,
      { cause: error },
    );
  }
}

export default async function preparar() {
  await crearBaseSiFalta(process.env.DATABASE_URL);
  aplicarMigraciones();
}
