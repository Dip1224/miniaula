import { Router } from 'express';
import { autenticar } from '../../middlewares/autenticar.js';
import { validar } from '../../middlewares/validar.js';
import { crearControladorUsuarios } from './usuarios.controller.js';
import { esquemaPerfilEntrada } from './usuarios.schemas.js';
import { crearServicioUsuarios } from './usuarios.service.js';

export function crearRutasUsuarios({ config, modelos }) {
  const controlador = crearControladorUsuarios(crearServicioUsuarios(modelos));
  const autenticado = autenticar({ config, modelos });
  const rutas = Router();

  rutas.get('/users/me', autenticado, controlador.obtenerPerfil);
  rutas.put(
    '/users/me',
    autenticado,
    validar({ body: esquemaPerfilEntrada }),
    controlador.actualizarPerfil,
  );

  return rutas;
}
