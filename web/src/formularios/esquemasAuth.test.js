import { describe, expect, it } from 'vitest';
import {
  cabeEnBcrypt,
  datosDePerfil,
  esquemaLogin,
  esquemaPerfil,
  esquemaRegistro,
} from './esquemasAuth.js';

function mensajes(resultado) {
  return Object.fromEntries(
    resultado.error.issues.map(({ path, message }) => [path.join('.'), message]),
  );
}

const registroValido = {
  nombre: 'Ana Prueba',
  email: 'ana@prueba.test',
  password: 'MiniAula2026!',
  rol: 'estudiante',
};

describe('cabeEnBcrypt', () => {
  it('cuenta bytes UTF-8, no caracteres', () => {
    expect(cabeEnBcrypt('a'.repeat(72))).toBe(true);
    expect(cabeEnBcrypt('a'.repeat(73))).toBe(false);
    expect(cabeEnBcrypt('ñ'.repeat(36))).toBe(true);
    expect(cabeEnBcrypt('ñ'.repeat(37))).toBe(false);
    expect(cabeEnBcrypt('😀'.repeat(18))).toBe(true);
    expect(cabeEnBcrypt('😀'.repeat(19))).toBe(false);
  });
});

describe('esquemaRegistro', () => {
  it('acepta datos válidos y recorta nombre y email', () => {
    const resultado = esquemaRegistro.safeParse({
      ...registroValido,
      nombre: '  Ana Prueba  ',
      email: '  ana@prueba.test ',
    });
    expect(resultado.data).toEqual(registroValido);
  });

  it('pide nombre de 2 a 80 caracteres', () => {
    expect(esquemaRegistro.safeParse({ ...registroValido, nombre: ' A ' }).success).toBe(false);
    expect(esquemaRegistro.safeParse({ ...registroValido, nombre: 'ab' }).success).toBe(true);
    expect(esquemaRegistro.safeParse({ ...registroValido, nombre: 'a'.repeat(80) }).success).toBe(
      true,
    );
    expect(esquemaRegistro.safeParse({ ...registroValido, nombre: 'a'.repeat(81) }).success).toBe(
      false,
    );
  });

  it.each(['sin-arroba', 'a@', '@b.co', 'ana@prueba', ''])('rechaza el email %j', (valor) => {
    const resultado = esquemaRegistro.safeParse({ ...registroValido, email: valor });
    expect(resultado.success).toBe(false);
    expect(mensajes(resultado)).toHaveProperty('email');
  });

  it('rechaza un email de más de 254 caracteres', () => {
    const largo = `${'a'.repeat(250)}@x.co`;
    expect(esquemaRegistro.safeParse({ ...registroValido, email: largo }).success).toBe(false);
  });

  it('pide contraseña de al menos 8 caracteres', () => {
    expect(esquemaRegistro.safeParse({ ...registroValido, password: '1234567' }).success).toBe(
      false,
    );
    expect(esquemaRegistro.safeParse({ ...registroValido, password: '12345678' }).success).toBe(
      true,
    );
  });

  it('limita la contraseña a 72 bytes UTF-8, también con multibyte', () => {
    const ok = esquemaRegistro.safeParse({ ...registroValido, password: 'ñ'.repeat(36) });
    expect(ok.success).toBe(true);

    const larga = esquemaRegistro.safeParse({ ...registroValido, password: 'ñ'.repeat(37) });
    expect(larga.success).toBe(false);
    expect(mensajes(larga).password).toMatch(/72 bytes/);

    const emojis = esquemaRegistro.safeParse({ ...registroValido, password: '😀'.repeat(19) });
    expect(emojis.success).toBe(false);
  });

  it('solo admite los roles estudiante e instructor', () => {
    expect(esquemaRegistro.safeParse({ ...registroValido, rol: 'instructor' }).success).toBe(true);
    for (const rol of ['', 'admin', undefined]) {
      const resultado = esquemaRegistro.safeParse({ ...registroValido, rol });
      expect(resultado.success).toBe(false);
      expect(mensajes(resultado).rol).toBe('Elige un rol');
    }
  });
});

describe('esquemaLogin', () => {
  it('pide email y contraseña', () => {
    const resultado = esquemaLogin.safeParse({ email: '  ', password: '' });
    expect(mensajes(resultado)).toEqual({
      email: 'Ingresa tu email',
      password: 'Ingresa tu contraseña',
    });
  });

  it('no exige 8 caracteres (solo la API sabe la clave real) pero sí el tope de 72 bytes', () => {
    expect(esquemaLogin.safeParse({ email: 'a@b.co', password: 'corta' }).success).toBe(true);
    expect(esquemaLogin.safeParse({ email: 'a@b.co', password: 'ñ'.repeat(37) }).success).toBe(
      false,
    );
  });
});

describe('esquemaPerfil', () => {
  const base = { nombre: 'Ana Prueba', passwordActual: '', passwordNueva: '' };

  it('permite guardar solo el nombre', () => {
    expect(esquemaPerfil.safeParse(base).success).toBe(true);
  });

  it('el nombre es obligatorio', () => {
    expect(mensajes(esquemaPerfil.safeParse({ ...base, nombre: ' ' })).nombre).toBeDefined();
  });

  it('pide la contraseña actual solo si hay contraseña nueva', () => {
    expect(esquemaPerfil.safeParse({ ...base, passwordActual: 'algo' }).success).toBe(true);

    const resultado = esquemaPerfil.safeParse({ ...base, passwordNueva: 'NuevaClave123' });
    expect(resultado.success).toBe(false);
    expect(mensajes(resultado)).toEqual({
      passwordActual: 'Ingresa tu contraseña actual para cambiarla',
    });
  });

  it('valida la contraseña nueva: mínimo 8 y máximo 72 bytes', () => {
    const corta = esquemaPerfil.safeParse({
      ...base,
      passwordActual: 'x',
      passwordNueva: '1234567',
    });
    expect(mensajes(corta).passwordNueva).toMatch(/al menos 8/);

    const larga = esquemaPerfil.safeParse({
      ...base,
      passwordActual: 'x',
      passwordNueva: 'ñ'.repeat(37),
    });
    expect(mensajes(larga).passwordNueva).toMatch(/72 bytes/);

    const justa = esquemaPerfil.safeParse({
      ...base,
      passwordActual: 'x',
      passwordNueva: 'ñ'.repeat(36),
    });
    expect(justa.success).toBe(true);
  });
});

describe('datosDePerfil', () => {
  it('sin contraseña nueva manda solo el nombre', () => {
    expect(datosDePerfil({ nombre: 'Ana', passwordActual: 'vieja', passwordNueva: '' })).toEqual({
      nombre: 'Ana',
    });
  });

  it('con contraseña nueva manda las dos', () => {
    expect(
      datosDePerfil({ nombre: 'Ana', passwordActual: 'vieja', passwordNueva: 'NuevaClave123' }),
    ).toEqual({ nombre: 'Ana', passwordActual: 'vieja', passwordNueva: 'NuevaClave123' });
  });
});
