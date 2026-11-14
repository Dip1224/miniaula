const PASO = { arriba: -1, abajo: 1 };

// Devuelve una lista nueva con el id de `indice` cambiado de lugar con su vecino de
// arriba o de abajo. En los bordes, con un índice fuera de la lista o una dirección
// desconocida, devuelve la misma lista (la misma referencia), sin modificarla.
export function moverLeccion(ids, indice, direccion) {
  const destino = indice + (PASO[direccion] ?? 0);
  if (destino === indice || indice < 0 || destino < 0 || destino >= ids.length) return ids;

  const nueva = [...ids];
  [nueva[indice], nueva[destino]] = [nueva[destino], nueva[indice]];
  return nueva;
}
