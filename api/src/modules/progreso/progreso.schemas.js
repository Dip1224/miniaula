import { z } from 'zod';

// Completar no recibe datos: cualquier campo es un error ("Campo no permitido").
export const esquemaCompletarEntrada = z.object({}).strict();

// Solo la forma: que las preguntas sean las de la lección y el índice una de sus opciones se mira en el servicio,
// después del bloqueo del curso (un cuarto intento con respuestas que no calzan es 422, no 400).
export const esquemaIntentoEntrada = z
  .object({
    respuestas: z.array(
      z.object({ preguntaId: z.number().int().min(1), indice: z.number().int().min(0) }).strict(),
    ),
  })
  .strict()
  .superRefine(({ respuestas }, ctx) => {
    const vistas = new Set();
    for (const [i, { preguntaId }] of respuestas.entries()) {
      if (vistas.has(preguntaId)) {
        ctx.addIssue({
          code: 'custom',
          message: 'La pregunta ya está respondida',
          path: ['respuestas', i, 'preguntaId'],
        });
      }
      vistas.add(preguntaId);
    }
  });
