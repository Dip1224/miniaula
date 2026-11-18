import { Router } from 'express';
import { autenticar } from '../../middlewares/autenticar.js';
import { requerirRol } from '../../middlewares/requerirRol.js';
import { validar } from '../../middlewares/validar.js';
import { esquemaPaginacion } from '../../utils/paginacion.js';
import { esquemaParamsId } from '../../utils/parametros.js';
import { crearControladorInscripciones } from './inscripciones.controller.js';
import { crearServicioInscripciones } from './inscripciones.service.js';

export function crearRutasInscripciones({ config, modelos }) {
  const controlador = crearControladorInscripciones(crearServicioInscripciones(modelos));
  const estudiante = [autenticar({ config, modelos }), requerirRol('estudiante')];
  const rutas = Router();

  rutas.post(
    '/cursos/:id/inscripcion',
    ...estudiante,
    validar({ params: esquemaParamsId }),
    controlador.inscribir,
  );
  rutas.get(
    '/inscripciones/mias',
    ...estudiante,
    validar({ query: esquemaPaginacion }),
    controlador.listarMias,
  );

  return rutas;
}
