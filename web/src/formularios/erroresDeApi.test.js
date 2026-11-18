import { describe, expect, it, vi } from 'vitest';
import { aplicarErroresDeApi, interpretarErrorDeApi } from './erroresDeApi.js';

function errorDeApi(status, error) {
  return { response: { status, data: { error } } };
}

const errorDeValidacion = errorDeApi(400, {
  code: 'VALIDACION',
  message: 'Datos inválidos',
  details: [
    { campo: 'email', mensaje: 'Email inválido' },
    { campo: 'password', mensaje: 'Muy corta' },
  ],
});

describe('interpretarErrorDeApi', () => {
  it('separa los errores por campo y no deja mensaje general', () => {
    expect(interpretarErrorDeApi(errorDeValidacion)).toEqual({
      campos: [
        { campo: 'email', mensaje: 'Email inválido' },
        { campo: 'password', mensaje: 'Muy corta' },
      ],
      general: null,
    });
  });

  it('ignora los detalles sin campo y usa el mensaje general', () => {
    const error = errorDeApi(400, {
      code: 'VALIDACION',
      message: 'Datos inválidos',
      details: [{ campo: '', mensaje: 'Cuerpo inválido' }],
    });
    expect(interpretarErrorDeApi(error)).toEqual({ campos: [], general: 'Datos inválidos' });
  });

  it('usa el mensaje de la API cuando no hay detalles', () => {
    const error = errorDeApi(422, {
      code: 'PASSWORD_ACTUAL_INCORRECTA',
      message: 'La contraseña actual es incorrecta',
      details: null,
    });
    expect(interpretarErrorDeApi(error)).toEqual({
      campos: [],
      general: 'La contraseña actual es incorrecta',
    });
  });

  it('avisa que no hay conexión si no hubo respuesta', () => {
    expect(interpretarErrorDeApi(new Error('Network Error')).general).toBe(
      'No se pudo conectar con el servidor',
    );
  });

  it('da un mensaje genérico si la respuesta no trae el formato esperado', () => {
    const error = { response: { status: 502, data: '<html>Bad Gateway</html>' } };
    expect(interpretarErrorDeApi(error)).toEqual({
      campos: [],
      general: 'Ocurrió un error inesperado',
    });
  });
});

describe('aplicarErroresDeApi', () => {
  it('llama a setError por cada campo y devuelve null', () => {
    const setError = vi.fn();

    expect(aplicarErroresDeApi(errorDeValidacion, setError)).toBeNull();

    expect(setError).toHaveBeenCalledTimes(2);
    expect(setError).toHaveBeenCalledWith(
      'email',
      { type: 'servidor', message: 'Email inválido' },
      { shouldFocus: true },
    );
    expect(setError).toHaveBeenCalledWith(
      'password',
      { type: 'servidor', message: 'Muy corta' },
      { shouldFocus: false },
    );
  });

  it('manda a su campo el error cuyo código está en camposPorCodigo', () => {
    const setError = vi.fn();
    const error = errorDeApi(409, {
      code: 'EMAIL_DUPLICADO',
      message: 'Ya existe una cuenta con ese email',
      details: null,
    });

    expect(aplicarErroresDeApi(error, setError, { EMAIL_DUPLICADO: 'email' })).toBeNull();
    expect(setError).toHaveBeenCalledWith(
      'email',
      { type: 'servidor', message: 'Ya existe una cuenta con ese email' },
      { shouldFocus: true },
    );
  });

  it('un código que no está en camposPorCodigo sigue como mensaje general', () => {
    const setError = vi.fn();
    const error = errorDeApi(429, {
      code: '__proto__',
      message: 'Demasiados intentos fallidos; espera unos minutos',
      details: null,
    });

    expect(aplicarErroresDeApi(error, setError, { EMAIL_DUPLICADO: 'email' })).toBe(
      'Demasiados intentos fallidos; espera unos minutos',
    );
    expect(setError).not.toHaveBeenCalled();
  });

  it('devuelve el mensaje general sin tocar los campos', () => {
    const setError = vi.fn();
    const error = errorDeApi(409, {
      code: 'EMAIL_DUPLICADO',
      message: 'Ya existe una cuenta con ese email',
      details: null,
    });

    expect(aplicarErroresDeApi(error, setError)).toBe('Ya existe una cuenta con ese email');
    expect(setError).not.toHaveBeenCalled();
  });
});
