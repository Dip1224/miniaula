import { MAXIMO_INTENTOS, MAXIMO_LECCIONES_POR_CURSO } from '../utils/catalogos.js';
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

export function errorCursoArchivado() {
  return reglaDeNegocio(
    'CURSO_ARCHIVADO',
    'El curso está archivado y no admite inscripciones nuevas',
  );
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

export function errorCuestionarioRendido(restriccion = 'no se puede cambiar su nota mínima') {
  return reglaDeNegocio('CURSO_CON_AVANCE', `Este cuestionario ya fue rendido: ${restriccion}`);
}

export function errorLeccionNoEsContenido() {
  return reglaDeNegocio(
    'LECCION_NO_ES_CONTENIDO',
    'Un cuestionario no se marca como completado: se completa aprobándolo',
  );
}

export function errorLeccionNoEsCuestionario() {
  return reglaDeNegocio('LECCION_NO_ES_CUESTIONARIO', 'Solo un cuestionario tiene preguntas');
}

export function errorIntentosAgotados() {
  return reglaDeNegocio(
    'INTENTOS_AGOTADOS',
    `Ya usaste los ${MAXIMO_INTENTOS} intentos de este cuestionario`,
  );
}

export function errorTipoNoEditable() {
  return reglaDeNegocio('TIPO_NO_EDITABLE', 'El tipo de una lección no se puede cambiar');
}

export function errorLimiteDeLecciones() {
  return reglaDeNegocio(
    'LIMITE_DE_LECCIONES',
    `Un curso puede tener hasta ${MAXIMO_LECCIONES_POR_CURSO} lecciones`,
  );
}

export function errorTransicionInvalida(desde, hacia) {
  return reglaDeNegocio('TRANSICION_INVALIDA', `No se puede pasar de ${desde} a ${hacia}`);
}
