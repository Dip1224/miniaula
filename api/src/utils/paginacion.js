import { z } from 'zod';

const LIMITE_POR_DEFECTO = 10;
const LIMITE_MAXIMO = 50;

export const esquemaPaginacion = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(LIMITE_MAXIMO).default(LIMITE_POR_DEFECTO),
});

export function aOffset({ page, limit }) {
  return { offset: (page - 1) * limit, limit };
}

export function respuestaPaginada(data, total, { page, limit }) {
  return {
    data,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}
