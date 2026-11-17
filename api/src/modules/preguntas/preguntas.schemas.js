import { z } from 'zod';

export const MAXIMO_OPCIONES = 6;

export const esquemaPreguntaEntrada = z
  .object({
    enunciado: z.string().trim().min(1).max(500),
    opciones: z.array(z.string().trim().min(1).max(200)).min(2).max(MAXIMO_OPCIONES),
    indiceCorrecto: z.number().int().min(0),
  })
  .strict()
  .refine(({ opciones, indiceCorrecto }) => indiceCorrecto < opciones.length, {
    message: 'Tiene que ser la posición de una de las opciones',
    path: ['indiceCorrecto'],
  });
