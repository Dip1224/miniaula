import { z } from 'zod';
import { ROLES } from '../../utils/roles.js';

const emailNormalizado = z.string().trim().toLowerCase();

export const esquemaRegistroEntrada = z
  .object({
    nombre: z.string().trim().min(2).max(80),
    email: emailNormalizado.pipe(z.email().min(3).max(254)),
    password: z.string().min(8).max(72),
    rol: z.enum(ROLES),
  })
  .strict();

export const esquemaLoginEntrada = z
  .object({
    email: emailNormalizado.min(1).max(254),
    password: z.string().min(1).max(72),
  })
  .strict();
