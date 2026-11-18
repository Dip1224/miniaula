// Qué botón muestra el detalle de un curso según la sesión, el curso y la inscripción:
// 'ingresar' | 'inscribirme' | 'continuar' | 'archivado' | null (instructor: sin botón).
export function accionDelDetalle({ usuario, curso, inscrito }) {
  if (usuario?.rol === 'instructor') return null;
  if (usuario && inscrito) return 'continuar';
  if (curso.estado === 'archivado') return 'archivado';
  return usuario ? 'inscribirme' : 'ingresar';
}

// Adónde lleva «Continuar»: a la primera lección del temario. Cuando exista
// `GET /cursos/:id/progreso`, tiene que llevar a la lección donde se quedó el estudiante.
// Si el curso no tiene lecciones, no hay adónde ir y vuelve a «Mis cursos».
export function rutaDeContinuar(curso) {
  const primera = curso.lecciones[0];
  return primera ? `/cursos/${curso.id}/lecciones/${primera.id}` : '/mis-cursos';
}

// «Empezar», «Continuar» o «Repasar» en «Mis cursos», según el avance.
export function textoDeAvance({ porcentaje, completado }) {
  if (completado || porcentaje >= 100) return 'Repasar';
  return porcentaje > 0 ? 'Continuar' : 'Empezar';
}
