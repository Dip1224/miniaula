import { z } from 'zod';

// Completar no recibe datos: cualquier campo es un error ("Campo no permitido").
export const esquemaCompletarEntrada = z.object({}).strict();
