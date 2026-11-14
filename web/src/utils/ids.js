const ID_MAXIMO = 2_147_483_647;

// Un id de la ruta es válido si es un entero de 1 a 2 147 483 647 escrito sin ceros a la
// izquierda (lo mismo que acepta la API); si no, la página dice "no encontrado" sin llamarla.
export function esIdValido(id) {
  return typeof id === 'string' && /^[1-9]\d{0,9}$/.test(id) && Number(id) <= ID_MAXIMO;
}
