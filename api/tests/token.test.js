import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import { cargarConfig } from '../src/config/index.js';
import { firmarToken, verificarToken } from '../src/utils/token.js';
import { envDePrueba } from './app-de-prueba.js';

const config = cargarConfig(envDePrueba);
const { secreto } = config.jwt;

const tokenInvalido = expect.objectContaining({ status: 401, code: 'TOKEN_INVALIDO' });

function ahoraEnSegundos() {
  return Math.floor(Date.now() / 1000);
}

function base64url(objeto) {
  return Buffer.from(JSON.stringify(objeto)).toString('base64url');
}

function firmarCon(payload, opciones = {}) {
  return jwt.sign(payload, secreto, { algorithm: 'HS256', expiresIn: '1h', ...opciones });
}

describe('firmarToken', () => {
  it('firma sub como texto, rol, iat y exp, y nada más', () => {
    const token = firmarToken({ id: 7, rol: 'estudiante' }, config.jwt);
    const payload = jwt.decode(token);
    const cabecera = jwt.decode(token, { complete: true }).header;

    expect(Object.keys(payload).sort()).toEqual(['exp', 'iat', 'rol', 'sub']);
    expect(payload.sub).toBe('7');
    expect(payload.rol).toBe('estudiante');
    expect(cabecera.alg).toBe('HS256');
  });

  it('usa la expiración de la config', () => {
    const { jwt: jwtDosHoras } = cargarConfig({ ...envDePrueba, JWT_EXPIRES_IN: '2h' });
    const payload = jwt.decode(firmarToken({ id: 1, rol: 'instructor' }, jwtDosHoras));

    expect(payload.exp - payload.iat).toBe(7200);
  });
});

describe('verificarToken', () => {
  it('devuelve id como número, rol y cuándo se emitió', () => {
    const token = firmarToken({ id: 7, rol: 'estudiante' }, config.jwt);

    expect(verificarToken(token, config.jwt)).toEqual({
      id: 7,
      rol: 'estudiante',
      emitidoEn: expect.any(Number),
    });
  });

  it('rechaza un token firmado con otro secreto', () => {
    const token = jwt.sign({ sub: '7', rol: 'estudiante' }, 'y'.repeat(32), { expiresIn: '1h' });

    expect(() => verificarToken(token, config.jwt)).toThrow(tokenInvalido);
  });

  it('rechaza un token vencido', () => {
    const token = jwt.sign({ sub: '7', rol: 'estudiante', exp: ahoraEnSegundos() - 10 }, secreto);

    expect(() => verificarToken(token, config.jwt)).toThrow(tokenInvalido);
  });

  it('rechaza un token HS512 firmado con el mismo secreto', () => {
    const token = firmarCon({ sub: '7', rol: 'estudiante' }, { algorithm: 'HS512' });

    expect(() => verificarToken(token, config.jwt)).toThrow(tokenInvalido);
  });

  it('rechaza un token sin firma (alg none)', () => {
    const payload = { sub: '7', rol: 'instructor', iat: ahoraEnSegundos() };
    const token = `${base64url({ alg: 'none', typ: 'JWT' })}.${base64url(payload)}.`;

    expect(() => verificarToken(token, config.jwt)).toThrow(tokenInvalido);
  });

  it.each([
    ['un rol fuera de la lista', { sub: '7', rol: 'admin' }],
    ['sub que no es número', { sub: 'abc', rol: 'estudiante' }],
    ['sub cero', { sub: '0', rol: 'estudiante' }],
    ['sub con cero inicial', { sub: '07', rol: 'estudiante' }],
    ['sub numérico en vez de texto', { sub: 7, rol: 'estudiante' }],
    ['sub fuera del rango de la base', { sub: '2147483648', rol: 'estudiante' }],
    ['sin sub', { rol: 'estudiante' }],
  ])('rechaza %s', (_caso, payload) => {
    expect(() => verificarToken(firmarCon(payload), config.jwt)).toThrow(tokenInvalido);
  });

  it.each(['abc', '', 'a.b.c'])('rechaza el texto %j', (texto) => {
    expect(() => verificarToken(texto, config.jwt)).toThrow(tokenInvalido);
  });
});
