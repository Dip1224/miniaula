import { z } from 'zod';
import { ROLES } from '../utils/catalogos.js';

// Ayuda de UI: las mismas reglas que valida la API, que es la que manda.
const MAX_BYTES_PASSWORD = 72;
const MENSAJE_PASSWORD_LARGA = `La contraseña es demasiado larga (máximo ${MAX_BYTES_PASSWORD} bytes)`;

export function cabeEnBcrypt(password) {
  return new TextEncoder().encode(password).length <= MAX_BYTES_PASSWORD;
}

const nombre = z
  .string()
  .trim()
  .min(2, 'El nombre debe tener al menos 2 caracteres')
  .max(80, 'El nombre puede tener hasta 80 caracteres');

const email = z
  .string()
  .trim()
  .min(3, 'El email debe tener al menos 3 caracteres')
  .max(254, 'El email puede tener hasta 254 caracteres')
  .pipe(z.email('Ingresa un email válido'));

const passwordNueva = z
  .string()
  .min(8, 'La contraseña debe tener al menos 8 caracteres')
  .refine(cabeEnBcrypt, MENSAJE_PASSWORD_LARGA);

export const esquemaLogin = z.object({
  email: z.string().trim().min(1, 'Ingresa tu email').max(254, 'El email es demasiado largo'),
  password: z.string().min(1, 'Ingresa tu contraseña').refine(cabeEnBcrypt, MENSAJE_PASSWORD_LARGA),
});

export const esquemaRegistro = z.object({
  nombre,
  email,
  password: passwordNueva,
  rol: z.enum(ROLES, { error: 'Elige un rol' }),
});

// Los campos de contraseña llegan como texto; vacío significa "no cambiarla".
export const esquemaPerfil = z
  .object({
    nombre,
    passwordActual: z.string().max(72, 'La contraseña actual es demasiado larga'),
    passwordNueva: z.string(),
  })
  .superRefine((valores, contexto) => {
    if (valores.passwordNueva === '') {
      return;
    }
    if (valores.passwordActual === '') {
      contexto.addIssue({
        code: 'custom',
        path: ['passwordActual'],
        message: 'Ingresa tu contraseña actual para cambiarla',
      });
    }
    const resultado = passwordNueva.safeParse(valores.passwordNueva);
    for (const { message } of resultado.error?.issues ?? []) {
      contexto.addIssue({ code: 'custom', path: ['passwordNueva'], message });
    }
  });

// Solo manda las contraseñas si hay una nueva: la API es estricta con los campos.
export function datosDePerfil({ nombre: nuevoNombre, passwordActual, passwordNueva: nueva }) {
  return nueva === ''
    ? { nombre: nuevoNombre }
    : { nombre: nuevoNombre, passwordActual, passwordNueva: nueva };
}
