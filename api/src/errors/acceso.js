import { AppError } from './AppError.js';

export function errorNoInscrito() {
  return new AppError(403, 'NO_INSCRITO', 'No estás inscrito en este curso');
}

export function errorLeccionBloqueada(tituloAnterior) {
  return new AppError(
    403,
    'LECCION_BLOQUEADA',
    `Completa «${tituloAnterior}» para abrir esta lección`,
  );
}
