function titular({ nota, notaMinima, aprobado, aprobadoEnEsteIntento, mejorNota }) {
  if (aprobadoEnEsteIntento) {
    return { tono: 'ok', texto: `¡Aprobaste el cuestionario! Sacaste ${nota}.` };
  }
  if (aprobado) {
    return {
      tono: 'ok',
      texto: `Esta vez sacaste ${nota}, pero el cuestionario sigue aprobado con tu mejor nota, ${mejorNota}.`,
    };
  }
  return {
    tono: 'error',
    texto: `No aprobaste. Sacaste ${nota} y la nota mínima es ${notaMinima}.`,
  };
}

const TONO = {
  ok: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  error: 'border-amber-200 bg-amber-50 text-amber-900',
};

// Resultado de un intento recién rendido: solo nota, aprobado e intentos, sin detalle por pregunta.
export function ResultadoIntento({ resultado }) {
  const { tono, texto } = titular(resultado);
  return (
    <div role="status" className={`flex flex-col gap-3 rounded-lg border p-4 ${TONO[tono]}`}>
      <p className="text-base font-semibold break-words">{texto}</p>
      <dl className="grid grid-cols-1 gap-1 text-sm sm:grid-cols-2">
        <div>
          <dt className="inline">Nota mínima:</dt>{' '}
          <dd className="inline">{resultado.notaMinima}</dd>
        </div>
        <div>
          <dt className="inline">Mejor nota:</dt> <dd className="inline">{resultado.mejorNota}</dd>
        </div>
        <div>
          <dt className="inline">Intentos restantes:</dt>{' '}
          <dd className="inline">{resultado.intentosRestantes}</dd>
        </div>
        <div>
          <dt className="inline">Intento:</dt>{' '}
          <dd className="inline">
            {resultado.intento} de {resultado.intento + resultado.intentosRestantes}
          </dd>
        </div>
      </dl>
      {resultado.cursoCompletado && (
        <p className="text-sm font-semibold">¡Completaste el curso! Felicitaciones.</p>
      )}
    </div>
  );
}
