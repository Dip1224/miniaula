import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import { crearEspecificacion } from './openapi.js';

export function crearRutasDocs() {
  const especificacion = crearEspecificacion();
  const rutas = Router();

  rutas.get('/openapi.json', (_req, res) => res.json(especificacion));
  rutas.use('/docs', swaggerUi.serve, swaggerUi.setup(especificacion));

  return rutas;
}
