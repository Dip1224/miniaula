import bcrypt from 'bcrypt';
import { firmarToken } from '../../src/utils/token.js';

const COSTO_EN_TESTS = 4;
let contador = 0;

export async function crearUsuario(
  modelos,
  { rol = 'estudiante', email, password = 'clave-de-prueba' } = {},
) {
  contador += 1;
  return modelos.Usuario.create({
    nombre: `Usuario ${contador}`,
    email: email ?? `usuario${contador}@prueba.test`,
    passwordHash: await bcrypt.hash(password, COSTO_EN_TESTS),
    rol,
  });
}

export function cabeceraDe(usuario, config) {
  return { Authorization: `Bearer ${firmarToken(usuario, config.jwt)}` };
}
