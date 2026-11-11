import { rateLimit } from 'express-rate-limit';
import { AppError } from '../errors/AppError.js';

const QUINCE_MINUTOS_MS = 15 * 60 * 1000;

function demasiadosIntentos(_req, _res, next) {
  next(
    new AppError(429, 'DEMASIADOS_INTENTOS', 'Demasiados intentos fallidos; espera unos minutos'),
  );
}

export function crearLimiteLogin({ max = 10, ventanaMs = QUINCE_MINUTOS_MS } = {}) {
  return rateLimit({
    windowMs: ventanaMs,
    limit: max,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: demasiadosIntentos,
  });
}
