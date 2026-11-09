import { AppError } from '../errors/AppError.js';

export function noEncontrado(_req, _res, next) {
  next(new AppError(404, 'NO_ENCONTRADO', 'Recurso no encontrado'));
}
