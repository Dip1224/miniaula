import { AppError } from './AppError.js';

export function errorNoEncontrado(mensaje) {
  return new AppError(404, 'NO_ENCONTRADO', mensaje);
}

export const MENSAJE_CURSO_NO_ENCONTRADO = 'Curso no encontrado';
export const MENSAJE_LECCION_NO_ENCONTRADA = 'Lección no encontrada';
