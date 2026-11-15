import { z } from 'zod';
import { MAXIMO_LECCIONES_POR_CURSO } from '../../utils/catalogos.js';
import { idEntero } from '../../utils/parametros.js';

function esUrlHttp(texto) {
  try {
    const { protocol } = new URL(texto);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

const titulo = z.string().trim().min(3).max(120);

const leccionDeContenido = z
  .object({
    tipo: z.literal('contenido'),
    titulo,
    contenido: z.string().trim().min(1).max(20000),
    videoUrl: z
      .string()
      .trim()
      .max(2048)
      .refine((url) => url === '' || esUrlHttp(url), { message: 'Debe ser una URL http o https' })
      .nullish()
      .transform((url) => url || null),
  })
  .strict();

const cuestionario = z
  .object({
    tipo: z.literal('cuestionario'),
    titulo,
    notaMinima: z.number().int().min(0).max(100),
  })
  .strict();

export const esquemaLeccionEntrada = z.discriminatedUnion('tipo', [
  leccionDeContenido,
  cuestionario,
]);

export const esquemaOrdenEntrada = z
  .object({
    orden: z
      .array(z.number().pipe(idEntero))
      .min(1)
      .max(MAXIMO_LECCIONES_POR_CURSO)
      .refine((ids) => new Set(ids).size === ids.length, {
        message: 'No puede repetir una lección',
      }),
  })
  .strict();
