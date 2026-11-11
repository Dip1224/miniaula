const HOSTS_LOCALES = new Set(['localhost', '127.0.0.1', 'db']);
const PROTOCOLOS_POSTGRES = new Set(['postgres:', 'postgresql:']);

function leerUrl(texto, variable) {
  if (!texto) {
    throw new Error(`Falta ${variable}`);
  }
  let url;
  try {
    url = new URL(texto);
  } catch {
    throw new Error(`${variable} no es una URL válida`);
  }
  if (!PROTOCOLOS_POSTGRES.has(url.protocol)) {
    throw new Error(`${variable} no es una URL de Postgres`);
  }
  return url;
}

function nombreBase(url) {
  return decodeURIComponent(url.pathname.slice(1));
}

function destino(url) {
  const host = url.hostname === 'localhost' ? '127.0.0.1' : url.hostname;
  return `${host}:${url.port || '5432'}/${nombreBase(url)}`;
}

export function validarDestinoPruebas({ urlDesarrollo, urlPruebas }) {
  const pruebas = leerUrl(urlPruebas, 'DATABASE_URL_TEST');

  if (!nombreBase(pruebas).endsWith('_test')) {
    throw new Error('DATABASE_URL_TEST tiene que apuntar a una base cuyo nombre termine en _test');
  }
  if (!HOSTS_LOCALES.has(pruebas.hostname)) {
    throw new Error('DATABASE_URL_TEST tiene que usar un host local (localhost, 127.0.0.1 o db)');
  }
  if (urlDesarrollo && destino(leerUrl(urlDesarrollo, 'DATABASE_URL')) === destino(pruebas)) {
    throw new Error('DATABASE_URL y DATABASE_URL_TEST apuntan a la misma base');
  }

  return urlPruebas;
}
