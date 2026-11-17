export function crearRepositorioProgreso() {
  const sinImplementar = async () => {
    throw new Error('sin implementar');
  };
  return {
    buscarInscripcion: sinImplementar,
    leccionesDeCursos: sinImplementar,
    progresosDeInscripciones: sinImplementar,
  };
}
