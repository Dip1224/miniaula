import { describe, expect, it } from 'vitest';
import { passwordNoSuperaBytesBcrypt } from '../src/utils/password.js';

describe('límite de bcrypt para la contraseña', () => {
  // [qué es, contraseña, se acepta]
  const CASOS = [
    ['72 caracteres de un byte', 'a'.repeat(72), true],
    ['73 caracteres de un byte', 'a'.repeat(73), false],
    ['36 caracteres que son 72 bytes', 'ñ'.repeat(36), true],
    ['37 caracteres que son 73 bytes', `${'ñ'.repeat(36)}A`, false],
  ];

  it.each(CASOS)('%s', (_caso, password, aceptada) => {
    expect(passwordNoSuperaBytesBcrypt(password)).toBe(aceptada);
  });
});
