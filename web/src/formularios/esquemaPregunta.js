import { z } from 'zod';

export const MINIMO_OPCIONES = 2;
export const MAXIMO_OPCIONES = 6;

// Ayuda de UI: las mismas reglas que valida la API, que es la que manda. Cada opción es un
// objeto porque `useFieldArray` lo necesita; al validar se devuelven como lista de textos.
export const esquemaPregunta = z
  .object({
    enunciado: z
      .string()
      .trim()
      .min(1, 'Escribe el enunciado')
      .max(500, 'El enunciado puede tener hasta 500 caracteres'),
    opciones: z
      .array(
        z.object({
          texto: z
            .string()
            .trim()
            .min(1, 'Escribe la opción')
            .max(200, 'La opción puede tener hasta 200 caracteres'),
        }),
      )
      .min(MINIMO_OPCIONES, `Agrega al menos ${MINIMO_OPCIONES} opciones`)
      .max(MAXIMO_OPCIONES, `Puede haber hasta ${MAXIMO_OPCIONES} opciones`),
    indiceCorrecto: z
      .number({ error: 'Marca cuál es la opción correcta' })
      .int({ error: 'Marca cuál es la opción correcta' })
      .min(0, { error: 'Marca cuál es la opción correcta' }),
  })
  .refine(({ opciones, indiceCorrecto }) => indiceCorrecto < opciones.length, {
    message: 'Marca cuál es la opción correcta',
    path: ['indiceCorrecto'],
  })
  .transform(({ enunciado, opciones, indiceCorrecto }) => ({
    enunciado,
    opciones: opciones.map(({ texto }) => texto),
    indiceCorrecto,
  }));

// La API no devuelve cuál es la correcta (D1): al editar hay que marcarla de nuevo.
export function valoresDePregunta(pregunta) {
  return {
    enunciado: pregunta?.enunciado ?? '',
    opciones: (pregunta?.opciones ?? ['', '']).map((texto) => ({ texto })),
    indiceCorrecto: null,
  };
}

// La API reporta `opciones.2`; en el formulario el campo es `opciones.2.texto`.
export function campoDelFormulario(campo) {
  return campo.replace(/^(opciones\.\d+)$/, '$1.texto');
}
