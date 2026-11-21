import { Router } from 'express';
import { autenticar } from '../../middlewares/autenticar.js';
import { cargarCursoInscrito, cargarLeccionInscrita } from '../../middlewares/inscripcion.js';
import { requerirRol } from '../../middlewares/requerirRol.js';
import { validar } from '../../middlewares/validar.js';
import { esquemaParamsId } from '../../utils/parametros.js';
import { crearControladorProgreso } from './progreso.controller.js';
import { esquemaCompletarEntrada, esquemaIntentoEntrada } from './progreso.schemas.js';
import { crearServicioProgreso } from './progreso.service.js';

export function crearRutasProgreso({ config, modelos }) {
  const controlador = crearControladorProgreso(crearServicioProgreso(modelos));
  const estudiante = [autenticar({ config, modelos }), requerirRol('estudiante')];
  const idDeLaRuta = validar({ params: esquemaParamsId });
  const rutas = Router();

  rutas.get(
    '/lecciones/:id',
    ...estudiante,
    idDeLaRuta,
    cargarLeccionInscrita({ modelos }),
    controlador.leccion,
  );
  rutas.get(
    '/cursos/:id/progreso',
    ...estudiante,
    idDeLaRuta,
    cargarCursoInscrito({ modelos }),
    controlador.progresoDelCurso,
  );
  rutas.post(
    '/lecciones/:id/completar',
    ...estudiante,
    idDeLaRuta,
    cargarLeccionInscrita({ modelos }),
    validar({ body: esquemaCompletarEntrada }),
    controlador.completar,
  );
  rutas.post(
    '/lecciones/:id/intentos',
    ...estudiante,
    idDeLaRuta,
    cargarLeccionInscrita({ modelos }),
    validar({ body: esquemaIntentoEntrada }),
    controlador.rendir,
  );

  return rutas;
}
