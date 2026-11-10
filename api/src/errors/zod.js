import { z } from 'zod';

z.config(z.locales.es());

function detallesDeIssue(issue) {
  if (issue.code === 'unrecognized_keys') {
    return issue.keys.map((clave) => ({
      campo: [...issue.path, clave].join('.'),
      mensaje: 'Campo no permitido',
    }));
  }
  return [{ campo: issue.path.join('.'), mensaje: issue.message }];
}

export function detallesDeZod(error) {
  return error.issues.flatMap(detallesDeIssue);
}

export function esErrorDeZod(error) {
  return error instanceof z.ZodError;
}
