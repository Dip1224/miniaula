import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const RAIZ_API = fileURLToPath(new URL('..', import.meta.url));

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

export function comandoDeMigraciones() {
  const { scripts } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const script = scripts['db:migrate'].trim();
  if (/["'`$&|;<>]/.test(script)) {
    throw new Error(
      'El script db:migrate tiene que ser un solo comando de node, sin comillas ni operadores',
    );
  }
  const [programa, ...argumentos] = script.split(/\s+/);
  if (programa !== 'node') {
    throw new Error('El script db:migrate tiene que empezar con "node"');
  }
  return {
    archivo: process.execPath,
    argumentos,
    opciones: { cwd: RAIZ_API, env: process.env, stdio: 'pipe' },
  };
}

function aplicarMigraciones() {
  const { archivo, argumentos, opciones } = comandoDeMigraciones();
  try {
    execFileSync(archivo, argumentos, opciones);
  } catch (error) {
    throw new Error(
      `No se pudieron aplicar las migraciones en la base de pruebas:\n${error.message}\n${error.stdout ?? ''}`,
      { cause: error },
    );
  }
}

export default async function preparar() {
  await crearBaseSiFalta(process.env.DATABASE_URL);
  aplicarMigraciones();
}
