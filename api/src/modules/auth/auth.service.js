import bcrypt from 'bcrypt';
import { errorCredencialesInvalidas } from '../../errors/auth.js';
import { serializarUsuario } from '../../utils/serializadores.js';
import { firmarToken } from '../../utils/token.js';
import { crearRepositorioUsuarios } from '../usuarios/usuarios.repository.js';

const COSTO_BCRYPT = 10;

let hashFalso;

function compararConHashFalso(password) {
  hashFalso ??= bcrypt.hash('sin-usuario', COSTO_BCRYPT);
  return hashFalso.then((hash) => bcrypt.compare(password, hash));
}

export function crearServicioAuth({ config, modelos }) {
  const usuarios = crearRepositorioUsuarios(modelos);

  return {
    async registrar({ nombre, email, password, rol }) {
      const passwordHash = await bcrypt.hash(password, COSTO_BCRYPT);
      const usuario = await usuarios.crear({ nombre, email, passwordHash, rol });
      return { token: firmarToken(usuario, config.jwt), usuario: serializarUsuario(usuario) };
    },

    async iniciarSesion({ email, password }) {
      const usuario = await usuarios.buscarPorEmailConHash(email);
      const coincide = usuario
        ? await bcrypt.compare(password, usuario.passwordHash)
        : await compararConHashFalso(password);
      if (!coincide) {
        throw errorCredencialesInvalidas();
      }
      return { token: firmarToken(usuario, config.jwt), usuario: serializarUsuario(usuario) };
    },
  };
}
