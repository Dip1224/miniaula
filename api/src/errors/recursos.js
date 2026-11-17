import { AppError } from './AppError.js';

export function errorNoEncontrado(mensaje) {
  return new AppError(404, 'NO_ENCONTRADO', mensaje);
}

export function errorInscripcionDuplicada() {
  return new AppError(409, 'INSCRIPCION_DUPLICADA', 'Ya estás inscrito en este curso');
}

export const MENSAJE_CURSO_NO_ENCONTRADO = 'Curso no encontrado';
export const MENSAJE_LECCION_NO_ENCONTRADA = 'Lección no encontrada';
export const MENSAJE_PREGUNTA_NO_ENCONTRADA = 'Pregunta no encontrada';
