import { AppError } from './AppError.js';

function reglaDeNegocio(code, message) {
  return new AppError(422, code, message);
}

export function errorCursoSinLecciones() {
  return reglaDeNegocio('CURSO_SIN_LECCIONES', 'El curso necesita al menos una lección');
}

export function errorCuestionarioSinPreguntas(titulo) {
  return reglaDeNegocio('CUESTIONARIO_SIN_PREGUNTAS', `La lección «${titulo}» no tiene preguntas`);
}

export function errorCursoConInscritos() {
  return reglaDeNegocio(
    'CURSO_CON_INSCRITOS',
    'El curso tiene estudiantes inscritos: no se puede eliminar; puedes archivarlo',
  );
}

export function errorCursoConAvance() {
  return reglaDeNegocio(
    'CURSO_CON_AVANCE',
    'El curso tiene estudiantes inscritos: no se pueden eliminar ni reordenar lecciones',
  );
}

export function errorTransicionInvalida(desde, hacia) {
  return reglaDeNegocio('TRANSICION_INVALIDA', `No se puede pasar de ${desde} a ${hacia}`);
}
