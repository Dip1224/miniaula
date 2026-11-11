import { z } from 'zod';

const ID_MAXIMO = 2_147_483_647;
const FORMATO_ID = /^[1-9]\d{0,9}$/;

export const idEntero = z
  .union([z.string(), z.number()])
  .refine((valor) => FORMATO_ID.test(String(valor)), {
    message: 'Debe ser un número entero positivo',
  })
  .transform(Number)
  .refine((valor) => valor <= ID_MAXIMO, { message: `No puede ser mayor que ${ID_MAXIMO}` });

export const esquemaParamsId = z.object({ id: idEntero }).strict();
