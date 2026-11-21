import { Router } from 'express';
import { autenticar } from '../../middlewares/autenticar.js';
import { cargarCursoInscrito, cargarLeccionInscrita } from '../../middlewares/inscripcion.js';
import { requerirRol } from '../../middlewares/requerirRol.js';
import { validar } from '../../middlewares/validar.js';
import { esquemaParamsId } from '../../utils/parametros.js';
import { crearControladorProgreso } from './progreso.controller.js';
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

  return rutas;
}
