import { AppError } from '../errors/AppError.js';
import { detallesDeZod } from '../errors/zod.js';

const PARTES = ['params', 'query', 'body'];

export function validar(esquemas) {
  return (req, _res, next) => {
    const validado = {};
    const detalles = [];

    for (const parte of PARTES.filter((nombre) => esquemas[nombre])) {
      const resultado = esquemas[parte].safeParse(req[parte] ?? {});
      if (resultado.success) {
        validado[parte] = resultado.data;
      } else {
        detalles.push(...detallesDeZod(resultado.error));
      }
    }

    if (detalles.length > 0) {
      return next(new AppError(400, 'VALIDACION', 'Datos inválidos', detalles));
    }

    req.validado = { ...req.validado, ...validado };
    return next();
  };
}
