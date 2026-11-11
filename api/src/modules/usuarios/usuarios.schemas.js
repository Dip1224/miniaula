import { z } from 'zod';

export const esquemaPerfilEntrada = z
  .object({
    nombre: z.string().trim().min(2).max(80).optional(),
    passwordActual: z.string().min(1).max(72).optional(),
    passwordNueva: z.string().min(8).max(72).optional(),
  })
  .strict()
  .refine((body) => body.nombre !== undefined || body.passwordNueva !== undefined, {
    message: 'Debe enviar nombre o passwordNueva',
  })
  .refine((body) => !body.passwordNueva || body.passwordActual !== undefined, {
    message: 'Se requiere la contraseña actual para cambiarla',
    path: ['passwordActual'],
  });
