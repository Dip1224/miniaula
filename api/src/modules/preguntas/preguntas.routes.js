import { Router } from 'express';
import { autenticar } from '../../middlewares/autenticar.js';
import { cargarLeccionPropia, cargarPreguntaPropia } from '../../middlewares/duenio.js';
import { requerirRol } from '../../middlewares/requerirRol.js';
import { validar } from '../../middlewares/validar.js';
import { esquemaParamsId } from '../../utils/parametros.js';
import { crearControladorPreguntas } from './preguntas.controller.js';
import { esquemaPreguntaEntrada } from './preguntas.schemas.js';
import { crearServicioPreguntas } from './preguntas.service.js';

export function crearRutasPreguntas({ config, modelos }) {
  const controlador = crearControladorPreguntas(crearServicioPreguntas(modelos));
  const instructor = [autenticar({ config, modelos }), requerirRol('instructor')];
  const idDeLaRuta = validar({ params: esquemaParamsId });
  const cuerpoPregunta = validar({ body: esquemaPreguntaEntrada });
  const rutas = Router();

  rutas.post(
    '/lecciones/:id/preguntas',
    ...instructor,
    idDeLaRuta,
    cargarLeccionPropia({ modelos }),
    cuerpoPregunta,
    controlador.crear,
  );
  rutas.put(
    '/preguntas/:id',
    ...instructor,
    idDeLaRuta,
    cargarPreguntaPropia({ modelos }),
    cuerpoPregunta,
    controlador.actualizar,
  );
  rutas.delete(
    '/preguntas/:id',
    ...instructor,
    idDeLaRuta,
    cargarPreguntaPropia({ modelos }),
    controlador.borrar,
  );

  return rutas;
}
