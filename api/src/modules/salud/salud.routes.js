import { Router } from 'express';

export function crearRutasSalud() {
  const rutas = Router();

  rutas.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  return rutas;
}
