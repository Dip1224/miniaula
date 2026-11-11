function aIso(fecha) {
  return fecha instanceof Date ? fecha.toISOString() : fecha;
}

export function serializarUsuario(usuario) {
  const { id, nombre, email, rol, creadoEn } = usuario.get?.({ plain: true }) ?? usuario;
  return { id, nombre, email, rol, creadoEn: aIso(creadoEn) };
}

export function serializarCurso() {
  throw new Error('sin implementar');
}

export function serializarCursoInstructor() {
  throw new Error('sin implementar');
}

export function serializarLeccion() {
  throw new Error('sin implementar');
}

export function serializarLeccionInstructor() {
  throw new Error('sin implementar');
}
