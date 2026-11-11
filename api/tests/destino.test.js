import { describe, expect, it } from 'vitest';
import { validarDestinoPruebas } from './destino.js';

const DESARROLLO = 'postgres://miniaula:clave-secreta@localhost:55432/miniaula';
const PRUEBAS = 'postgres://miniaula:clave-secreta@localhost:55432/miniaula_test';

function validar(urlDesarrollo, urlPruebas) {
  return () => validarDestinoPruebas({ urlDesarrollo, urlPruebas });
}

describe('validarDestinoPruebas', () => {
  it('acepta la configuración de ejemplo', () => {
    expect(validarDestinoPruebas({ urlDesarrollo: DESARROLLO, urlPruebas: PRUEBAS })).toBe(PRUEBAS);
  });

  it('acepta pruebas sin URL de desarrollo', () => {
    expect(validarDestinoPruebas({ urlDesarrollo: undefined, urlPruebas: PRUEBAS })).toBe(PRUEBAS);
  });

  it('acepta el host db de Docker', () => {
    const enDocker = 'postgres://miniaula:clave@db:5432/miniaula_test';
    expect(validarDestinoPruebas({ urlDesarrollo: DESARROLLO, urlPruebas: enDocker })).toBe(
      enDocker,
    );
  });

  it.each([
    ['falta la URL de pruebas', undefined, /DATABASE_URL_TEST/],
    ['la URL de pruebas está vacía', '', /DATABASE_URL_TEST/],
    ['la URL de pruebas no es una URL', 'no-es-url', /DATABASE_URL_TEST/],
    ['la URL de pruebas no es de Postgres', 'mysql://localhost:3306/miniaula_test', /Postgres/],
    ['la base no termina en _test', 'postgres://u:c@localhost:55432/miniaula', /_test/],
    ['el host no es local', 'postgres://u:c@servidor.ejemplo.com:5432/miniaula_test', /host/],
  ])('rechaza cuando %s', (_caso, urlPruebas, mensaje) => {
    expect(validar(DESARROLLO, urlPruebas)).toThrow(mensaje);
  });

  it('rechaza cuando desarrollo y pruebas apuntan a la misma base', () => {
    expect(validar(PRUEBAS, PRUEBAS)).toThrow(/misma base/);
  });

  it('rechaza la misma base aunque una diga localhost y la otra 127.0.0.1', () => {
    const conIp = 'postgres://otro:otra@127.0.0.1:55432/miniaula_test';
    expect(validar(PRUEBAS, conIp)).toThrow(/misma base/);
  });

  it('rechaza la misma base aunque una omita el puerto 5432', () => {
    const sinPuerto = 'postgres://u:c@localhost/miniaula_test';
    const conPuerto = 'postgres://u:c@localhost:5432/miniaula_test';
    expect(validar(sinPuerto, conPuerto)).toThrow(/misma base/);
  });

  it('nunca muestra la contraseña en el mensaje', () => {
    expect(validar(PRUEBAS, PRUEBAS)).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('clave-secreta') }),
    );
  });
});
