import { z } from 'zod';
import {
  CATEGORIAS,
  ESTADOS_CURSO,
  ESTADOS_PEDIBLES_CURSO,
  NIVELES,
} from '../../utils/catalogos.js';
import { esquemaPaginacion } from '../../utils/paginacion.js';

export const esquemaCursoEntrada = z
  .object({
    titulo: z.string().trim().min(3).max(120),
    descripcion: z
      .string()
      .trim()
      .max(2000)
      .nullish()
      .transform((descripcion) => descripcion || null),
    categoria: z.enum(CATEGORIAS),
    nivel: z.enum(NIVELES),
  })
  .strict();

export const esquemaListadoCursos = esquemaPaginacion.extend({
  estado: z.enum(ESTADOS_CURSO).optional(),
});

export const esquemaEstadoEntrada = z.object({ estado: z.enum(ESTADOS_PEDIBLES_CURSO) }).strict();
