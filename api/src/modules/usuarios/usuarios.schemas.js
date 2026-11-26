import { z } from 'zod';
import { MENSAJE_PASSWORD_LARGA, passwordNoSuperaBytesBcrypt } from '../../utils/password.js';

export const esquemaPerfilEntrada = z
  .object({
    nombre: z.string().trim().min(2).max(80),
    passwordActual: z.string().min(1).max(72).optional(),
    passwordNueva: z
      .string()
      .min(8)
      .refine(passwordNoSuperaBytesBcrypt, { message: MENSAJE_PASSWORD_LARGA })
      .optional(),
  })
  .strict()
  .refine((body) => !body.passwordNueva || body.passwordActual !== undefined, {
    message: 'Se requiere la contraseña actual para cambiarla',
    path: ['passwordActual'],
  });
