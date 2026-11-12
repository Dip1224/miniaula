import bcrypt from 'bcrypt';
import { errorPasswordActualIncorrecta } from '../../errors/auth.js';
import { serializarUsuario } from '../../utils/serializadores.js';
import { crearRepositorioUsuarios } from './usuarios.repository.js';

const COSTO_BCRYPT = 10;

export function crearServicioUsuarios(modelos) {
  const usuarios = crearRepositorioUsuarios(modelos);

  return {
    async obtenerPerfil(id) {
      return serializarUsuario(await usuarios.buscarPorId(id));
    },

    async actualizarPerfil(id, { nombre, passwordActual, passwordNueva }) {
      const usuario = await usuarios.buscarPorIdConHash(id);
      const datos = {};

      if (nombre !== undefined) {
        datos.nombre = nombre;
      }
      if (passwordNueva) {
        if (!(await bcrypt.compare(passwordActual, usuario.passwordHash))) {
          throw errorPasswordActualIncorrecta();
        }
        datos.passwordHash = await bcrypt.hash(passwordNueva, COSTO_BCRYPT);
      }

      return serializarUsuario(await usuarios.actualizar(usuario, datos));
    },
  };
}
