import { Router } from 'express';

export const rutasSalud = Router();

rutasSalud.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});
