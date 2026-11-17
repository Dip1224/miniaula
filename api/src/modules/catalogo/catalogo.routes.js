import { Router } from 'express';
import { validar } from '../../middlewares/validar.js';
import { esquemaParamsId } from '../../utils/parametros.js';
import { crearControladorCatalogo } from './catalogo.controller.js';
import { esquemaListadoCatalogo } from './catalogo.schemas.js';
import { crearServicioCatalogo } from './catalogo.service.js';

export function crearRutasCatalogo({ modelos }) {
  const controlador = crearControladorCatalogo(crearServicioCatalogo(modelos));
  const rutas = Router();

  rutas.get('/cursos', validar({ query: esquemaListadoCatalogo }), controlador.listar);
  rutas.get('/cursos/:id', validar({ params: esquemaParamsId }), controlador.detalle);

  return rutas;
}
