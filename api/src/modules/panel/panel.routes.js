import { Router } from 'express';
import { autenticar } from '../../middlewares/autenticar.js';
import { cargarCursoPropio } from '../../middlewares/duenio.js';
import { requerirRol } from '../../middlewares/requerirRol.js';
import { validar } from '../../middlewares/validar.js';
import { esquemaParamsId } from '../../utils/parametros.js';
import { crearControladorPanel } from './panel.controller.js';
import { crearServicioPanel } from './panel.service.js';

export function crearRutasPanel({ config, modelos }) {
  const controlador = crearControladorPanel(crearServicioPanel(modelos));
  const rutas = Router();

  rutas.get(
    '/instructor/cursos/:id/resumen',
    autenticar({ config, modelos }),
    requerirRol('instructor'),
    validar({ params: esquemaParamsId }),
    cargarCursoPropio({ modelos }),
    controlador.resumen,
  );

  return rutas;
}
