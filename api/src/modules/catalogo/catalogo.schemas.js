import { z } from 'zod';
import { CATEGORIAS } from '../../utils/catalogos.js';
import { esquemaPaginacion } from '../../utils/paginacion.js';

export const LARGO_MAXIMO_BUSQUEDA = 100;

export const esquemaListadoCatalogo = esquemaPaginacion.extend({
  categoria: z.enum(CATEGORIAS).optional(),
  q: z
    .string()
    .trim()
    .max(LARGO_MAXIMO_BUSQUEDA)
    .optional()
    .transform((q) => q || undefined),
});
