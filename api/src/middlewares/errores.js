import { AppError } from '../errors/AppError.js';

function responder(res, status, code, message, details = null) {
  return res.status(status).json({ error: { code, message, details } });
}

export function errores(err, req, res, _next) {
  if (err instanceof AppError) {
    return responder(res, err.status, err.code, err.message, err.details);
  }

  if (err.type === 'entity.parse.failed') {
    return responder(res, 400, 'JSON_INVALIDO', 'El cuerpo no es un JSON válido');
  }

  req.log.error({ err }, 'Error no controlado');
  return responder(res, 500, 'ERROR_INTERNO', 'Error interno del servidor');
}
