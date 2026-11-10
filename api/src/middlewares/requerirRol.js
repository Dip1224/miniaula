import { errorNoAutenticado, errorSinPermiso } from '../errors/auth.js';
import { esRolValido } from '../utils/roles.js';

export function requerirRol(...roles) {
  if (roles.length === 0 || !roles.every(esRolValido)) {
    throw new Error(`requerirRol necesita roles válidos y recibió: [${roles.join(', ')}]`);
  }

  return (req, _res, next) => {
    if (!req.usuario) {
      return next(errorNoAutenticado());
    }
    if (!roles.includes(req.usuario.rol)) {
      return next(errorSinPermiso());
    }
    return next();
  };
}
