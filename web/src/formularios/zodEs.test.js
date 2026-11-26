import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import './zodEs.js';

const mensaje = (esquema, valor) => esquema.safeParse(valor).error.issues[0].message;

describe('mensajes de Zod en español', () => {
  it('un tipo equivocado no sale en inglés', () => {
    expect(mensaje(z.string(), 5)).toBe('Entrada inválida: se esperaba texto, recibido número');
    expect(mensaje(z.string(), 5)).not.toMatch(/Invalid input|expected/i);
  });

  it('los límites por defecto salen en español', () => {
    expect(mensaje(z.string().min(3), 'a')).toMatch(/Demasiado pequeño/);
    expect(mensaje(z.string().max(1), 'abc')).toMatch(/Demasiado grande/);
  });

  it('un mensaje propio del esquema tiene prioridad', () => {
    expect(mensaje(z.string().min(3, 'Muy corto'), 'a')).toBe('Muy corto');
  });
});
