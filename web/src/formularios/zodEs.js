import { z } from 'zod';

// Mensajes por defecto de Zod en español (los que no llevan texto propio). La API hace lo
// mismo en `api/src/errors/zod.js`. Se importa una vez, desde `main.jsx`.
z.config(z.locales.es());
