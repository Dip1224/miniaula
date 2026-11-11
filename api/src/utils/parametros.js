import { z } from 'zod';

export const idEntero = z.custom(() => {
  throw new Error('sin implementar');
});

export const esquemaParamsId = z.object({ id: idEntero }).strict();
