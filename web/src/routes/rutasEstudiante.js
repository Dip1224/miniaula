// Qué botón muestra el detalle de un curso según la sesión, el curso y la inscripción:
// 'ingresar' | 'inscribirme' | 'continuar' | 'archivado' | null (instructor: sin botón).
export function accionDelDetalle({ usuario, curso, inscrito }) {
  if (usuario?.rol === 'instructor') return null;
  if (usuario && inscrito) return 'continuar';
  if (curso.estado === 'archivado') return 'archivado';
  return usuario ? 'inscribirme' : 'ingresar';
}

// Adónde lleva «Continuar»: a la primera lección `disponible` del progreso (donde se quedó el
// estudiante). Sin progreso todavía o sin lección disponible (curso terminado) va a la primera
// del temario, y si el curso no tiene lecciones vuelve a «Mis cursos».
export function rutaDeContinuar(curso, progreso) {
  const primera = curso.lecciones[0];
  if (!primera) return '/mis-cursos';
  const disponible = progreso?.lecciones?.find(({ estado }) => estado === 'disponible');
  return `/cursos/${curso.id}/lecciones/${(disponible ?? primera).id}`;
}

// «Empezar», «Continuar» o «Repasar» en «Mis cursos», según el avance.
export function textoDeAvance({ porcentaje, completado }) {
  if (completado || porcentaje >= 100) return 'Repasar';
  return porcentaje > 0 ? 'Continuar' : 'Empezar';
}
