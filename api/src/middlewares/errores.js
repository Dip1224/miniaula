import { UniqueConstraintError } from 'sequelize';
import { AppError } from '../errors/AppError.js';
import { detallesDeZod, esErrorDeZod } from '../errors/zod.js';

const ERRORES_DEL_CLIENTE = {
  413: {
    code: 'CUERPO_DEMASIADO_GRANDE',
    message: 'El cuerpo de la solicitud es demasiado grande',
  },
  415: { code: 'TIPO_NO_SOPORTADO', message: 'Tipo de contenido no soportado' },
};

const SOLICITUD_INVALIDA = { code: 'SOLICITUD_INVALIDA', message: 'Solicitud inválida' };

const CONFLICTOS_DE_UNICIDAD = {
  usuarios_email_unico: { code: 'EMAIL_DUPLICADO', message: 'Ya existe una cuenta con ese email' },
};

const CONFLICTO = { code: 'CONFLICTO', message: 'El recurso ya existe' };

function conflictoDe(err) {
  const restriccion = err.parent?.constraint ?? err.original?.constraint;
  return CONFLICTOS_DE_UNICIDAD[restriccion] ?? CONFLICTO;
}

function responder(res, status, code, message, details = null) {
  return res.status(status).json({ error: { code, message, details } });
}

function esErrorDelCliente(err) {
  return err.expose === true && err.status >= 400 && err.status < 500;
}

export function errores(err, req, res, _next) {
  if (err instanceof AppError) {
    return responder(res, err.status, err.code, err.message, err.details);
  }

  if (esErrorDeZod(err)) {
    return responder(res, 400, 'VALIDACION', 'Datos inválidos', detallesDeZod(err));
  }

  if (err instanceof UniqueConstraintError) {
    const { code, message } = conflictoDe(err);
    return responder(res, 409, code, message);
  }

  if (err.type === 'entity.parse.failed') {
    return responder(res, 400, 'JSON_INVALIDO', 'El cuerpo no es un JSON válido');
  }

  if (esErrorDelCliente(err)) {
    const { code, message } = ERRORES_DEL_CLIENTE[err.status] ?? SOLICITUD_INVALIDA;
    return responder(res, err.status, code, message);
  }

  req.log.error({ err }, 'Error no controlado');
  return responder(res, 500, 'ERROR_INTERNO', 'Error interno del servidor');
}
