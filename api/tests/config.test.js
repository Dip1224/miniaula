import { describe, expect, it } from 'vitest';
import { cargarConfig } from '../src/config/index.js';
import { envDePrueba } from './app-de-prueba.js';

describe('cargarConfig', () => {
  it('devuelve la config con valores por defecto', () => {
    const config = cargarConfig({ ...envDePrueba, NODE_ENV: undefined, LOG_LEVEL: undefined });

    expect(config).toEqual({
      entorno: 'development',
      puerto: 3000,
      baseDatosUrl: envDePrueba.DATABASE_URL,
      jwt: { secreto: envDePrueba.JWT_SECRET, expiraEn: '1d' },
      corsOrigenes: ['http://localhost:5173'],
      nivelLog: 'info',
    });
    expect(Object.isFrozen(config)).toBe(true);
  });

  it('separa varios orígenes de CORS', () => {
    const config = cargarConfig({
      ...envDePrueba,
      CORS_ORIGIN: 'http://localhost:8080, http://localhost:5173',
    });

    expect(config.corsOrigenes).toEqual(['http://localhost:8080', 'http://localhost:5173']);
  });

  it('sin variables obligatorias lanza y nombra cada una', () => {
    expect(() => cargarConfig({})).toThrow(/DATABASE_URL/);
    expect(() => cargarConfig({})).toThrow(/JWT_SECRET/);
    expect(() => cargarConfig({})).toThrow(/CORS_ORIGIN/);
  });

  it('rechaza un JWT_SECRET de 31 caracteres', () => {
    expect(() => cargarConfig({ ...envDePrueba, JWT_SECRET: 'x'.repeat(31) })).toThrow(
      /JWT_SECRET/,
    );
  });

  it('nunca muestra el valor de una variable en el mensaje', () => {
    const secreto = 'secreto-corto-que-no-debe-salir';

    expect(() => cargarConfig({ ...envDePrueba, JWT_SECRET: secreto })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining(secreto) }),
    );
  });

  it('rechaza una DATABASE_URL que no es de Postgres', () => {
    expect(() =>
      cargarConfig({ ...envDePrueba, DATABASE_URL: 'mysql://localhost/miniaula' }),
    ).toThrow(/DATABASE_URL/);
  });

  it.each(['un-dia', '3600', '0s', '1x', ''])('rechaza JWT_EXPIRES_IN=%j', (valor) => {
    expect(() => cargarConfig({ ...envDePrueba, JWT_EXPIRES_IN: valor })).toThrow(/JWT_EXPIRES_IN/);
  });

  it.each(['3600s', '15m', '12h', '7d'])('acepta JWT_EXPIRES_IN=%j', (valor) => {
    expect(cargarConfig({ ...envDePrueba, JWT_EXPIRES_IN: valor }).jwt.expiraEn).toBe(valor);
  });

  it('rechaza un origen de CORS que no es URL', () => {
    expect(() => cargarConfig({ ...envDePrueba, CORS_ORIGIN: 'no-es-url' })).toThrow(/CORS_ORIGIN/);
  });
});
