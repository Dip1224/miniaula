import { Router } from 'express';
import { autenticar } from '../../middlewares/autenticar.js';
import { cargarPreguntaPropia } from '../../middlewares/duenio.js';
import { requerirRol } from '../../middlewares/requerirRol.js';
import { validar } from '../../middlewares/validar.js';
import { esquemaParamsId } from '../../utils/parametros.js';
import { crearControladorPreguntas } from './preguntas.controller.js';
import { crearServicioPreguntas } from './preguntas.service.js';

export function crearRutasPreguntas({ config, modelos }) {
  const controlador = crearControladorPreguntas(crearServicioPreguntas(modelos));
  const rutas = Router();

  rutas.delete(
    '/preguntas/:id',
    autenticar({ config, modelos }),
    requerirRol('instructor'),
    validar({ params: esquemaParamsId }),
    cargarPreguntaPropia({ modelos }),
    controlador.borrar,
  );

  return rutas;
}
