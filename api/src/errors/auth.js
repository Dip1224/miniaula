import { AppError } from './AppError.js';

export function errorNoAutenticado() {
  return new AppError(401, 'NO_AUTENTICADO', 'Se requiere iniciar sesión');
}

export function errorTokenInvalido() {
  return new AppError(401, 'TOKEN_INVALIDO', 'Token inválido o vencido');
}

export function errorSinPermiso() {
  return new AppError(403, 'SIN_PERMISO', 'No tienes permiso para esta acción');
}

export function errorCredencialesInvalidas() {
  return new AppError(401, 'CREDENCIALES_INVALIDAS', 'Email o contraseña incorrectos');
}

export function errorPasswordActualInvalida() {
  return new AppError(401, 'PASSWORD_ACTUAL_INVALIDA', 'La contraseña actual no es correcta');
}
