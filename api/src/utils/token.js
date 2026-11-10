import jwt from 'jsonwebtoken';
import { errorTokenInvalido } from '../errors/auth.js';
import { esRolValido } from './roles.js';

const ALGORITMO = 'HS256';
const SUB_VALIDO = /^[1-9]\d*$/;
const ID_MAXIMO = 2147483647;

export function firmarToken({ id, rol }, { secreto, expiraEn }) {
  return jwt.sign({ rol }, secreto, {
    algorithm: ALGORITMO,
    expiresIn: expiraEn,
    subject: String(id),
  });
}

function leerPayload(token, secreto) {
  try {
    return jwt.verify(token, secreto, { algorithms: [ALGORITMO] });
  } catch {
    throw errorTokenInvalido();
  }
}

function esSubValido(sub) {
  return typeof sub === 'string' && SUB_VALIDO.test(sub) && Number(sub) <= ID_MAXIMO;
}

export function verificarToken(token, { secreto }) {
  const payload = leerPayload(token, secreto);

  if (!esSubValido(payload.sub) || !esRolValido(payload.rol) || !Number.isInteger(payload.iat)) {
    throw errorTokenInvalido();
  }

  return { id: Number(payload.sub), rol: payload.rol, emitidoEn: payload.iat };
}
