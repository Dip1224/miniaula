import { errorNoAutenticado, errorTokenInvalido } from '../errors/auth.js';
import { crearRepositorioUsuarios } from '../modules/usuarios/usuarios.repository.js';
import { verificarToken } from '../utils/token.js';

const CABECERA_BEARER = /^Bearer\s+(\S+)$/i;

function extraerToken(cabecera) {
  return typeof cabecera === 'string' ? (CABECERA_BEARER.exec(cabecera.trim())?.[1] ?? null) : null;
}

function emitidoAntesDeExistir(emitidoEn, usuario) {
  return emitidoEn < Math.floor(usuario.creadoEn.getTime() / 1000);
}

export function autenticar({ config, modelos }) {
  const usuarios = crearRepositorioUsuarios(modelos);

  return async (req, _res, next) => {
    const token = extraerToken(req.headers.authorization);
    if (!token) {
      throw errorNoAutenticado();
    }

    const { id, emitidoEn } = verificarToken(token, config.jwt);
    const usuario = await usuarios.buscarPorId(id);
    if (!usuario) {
      throw errorNoAutenticado();
    }
    if (emitidoAntesDeExistir(emitidoEn, usuario)) {
      throw errorTokenInvalido();
    }

    req.usuario = { id: usuario.id, rol: usuario.rol };
    next();
  };
}
