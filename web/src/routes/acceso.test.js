import { describe, expect, it } from 'vitest';
import { decidirAcceso } from './acceso.js';

const estudiante = { id: 1, rol: 'estudiante' };
const instructor = { id: 2, rol: 'instructor' };

describe('decidirAcceso', () => {
  it('sin usuario manda a login', () => {
    expect(decidirAcceso(null, ['instructor'])).toBe('login');
    expect(decidirAcceso(null)).toBe('login');
  });

  it('un estudiante en una ruta de instructor no tiene permiso', () => {
    expect(decidirAcceso(estudiante, ['instructor'])).toBe('sin-permiso');
  });

  it('un estudiante en una ruta solo de sesión pasa', () => {
    expect(decidirAcceso(estudiante)).toBe('permitir');
  });

  it('un instructor en una ruta de instructor pasa', () => {
    expect(decidirAcceso(instructor, ['instructor'])).toBe('permitir');
  });
});
