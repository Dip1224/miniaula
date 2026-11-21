import { AppError } from '../errors/AppError.js';

function errorRespuestas(campo, mensaje) {
  return new AppError(400, 'VALIDACION', 'Datos inválidos', [{ campo, mensaje }]);
}

// Califica un intento en el servidor (RN-02): `preguntas` trae `indiceCorrecto` (scope conRespuesta) y nunca sale de
// acá; solo vuelve la nota de 0 a 100. Las respuestas tienen que ser exactamente las preguntas de la lección (ni de
// más, ni de menos, ni de otra) y cada índice, una de sus opciones; si no, 400 sin calificar.
export function calificar(preguntas, respuestas) {
  const porId = new Map(preguntas.map((p) => [p.id, p]));
  const calzan =
    respuestas.length === porId.size && respuestas.every(({ preguntaId }) => porId.has(preguntaId));
  if (!calzan) {
    throw errorRespuestas(
      'respuestas',
      'Tiene que responder cada pregunta del cuestionario exactamente una vez',
    );
  }

  let correctas = 0;
  for (const [i, { preguntaId, indice }] of respuestas.entries()) {
    const pregunta = porId.get(preguntaId);
    if (indice >= pregunta.opciones.length) {
      throw errorRespuestas(`respuestas.${i}.indice`, 'Tiene que ser una de las opciones');
    }
    if (indice === pregunta.indiceCorrecto) {
      correctas += 1;
    }
  }
  return Math.round((100 * correctas) / preguntas.length);
}
