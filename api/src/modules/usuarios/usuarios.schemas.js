import { z } from 'zod';

const passwordNoSuperaBytesBcrypt = (password) => Buffer.byteLength(password, 'utf8') <= 72;
const MENSAJE_PASSWORD_LARGA = 'La contraseña es demasiado larga';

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
