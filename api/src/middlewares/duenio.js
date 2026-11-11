function sinImplementar() {
  return () => {
    throw new Error('sin implementar');
  };
}

export function cargarCursoPropio() {
  return sinImplementar();
}

export function cargarLeccionPropia() {
  return sinImplementar();
}

export function cargarPreguntaPropia() {
  return sinImplementar();
}
