import { MAXIMO_INTENTOS } from './catalogos.js';

// Estado de cada lección para una inscripción (RN-01): la primera siempre está disponible y cada una se abre cuando la
// anterior está completada. Un cuestionario solo se guarda como completado si se aprobó, así que acá no se mira la
// nota. Es la única fórmula del porcentaje: la usan el progreso, "Mis cursos" y el panel.
export function estadoDeLecciones(lecciones, progresos) {
  const completadas = new Set(progresos.filter((p) => p.completada).map((p) => p.leccionId));
  const ordenadas = [...lecciones].sort((a, b) => a.orden - b.orden);

  let anteriorCompletada = true;
  const estados = ordenadas.map(({ id }) => {
    const estaCompletada = completadas.has(id);
    const estado = estaCompletada ? 'completada' : anteriorCompletada ? 'disponible' : 'bloqueada';
    anteriorCompletada = estaCompletada;
    return { id, estado };
  });

  const total = estados.length;
  const hechas = estados.filter((l) => l.estado === 'completada').length;
  return {
    lecciones: estados,
    porcentaje: total === 0 ? 0 : Math.round((100 * hechas) / total),
    completado: total > 0 && hechas === total,
  };
}

export function primeraDisponible({ lecciones }) {
  return lecciones.find((l) => l.estado === 'disponible')?.id ?? null;
}

// Intentos de un cuestionario para una inscripción (RN-03). `aprobado` mira la mejor nota, no el último intento: aprobar
// con 80 y repetir con 40 sigue aprobado.
export function resumenDeIntentos(progreso, notaMinima) {
  const intentos = progreso?.intentos ?? 0;
  const mejorNota = progreso?.mejorNota ?? null;
  return {
    intentos,
    intentosRestantes: Math.max(0, MAXIMO_INTENTOS - intentos),
    mejorNota,
    aprobado: mejorNota !== null && mejorNota >= notaMinima,
  };
}
