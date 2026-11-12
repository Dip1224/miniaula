import { Router } from 'express';
import { validar } from '../../middlewares/validar.js';
import { crearControladorAuth } from './auth.controller.js';
import { esquemaLoginEntrada, esquemaRegistroEntrada } from './auth.schemas.js';
import { crearServicioAuth } from './auth.service.js';

export function crearRutasAuth({ config, modelos }) {
  const controlador = crearControladorAuth(crearServicioAuth({ config, modelos }));
  const rutas = Router();

  rutas.post('/auth/register', validar({ body: esquemaRegistroEntrada }), controlador.registrar);
  rutas.post('/auth/login', validar({ body: esquemaLoginEntrada }), controlador.iniciarSesion);

  return rutas;
}
