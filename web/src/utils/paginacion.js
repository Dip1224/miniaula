// Lee `?page=` de la URL: un entero positivo de hasta 6 dígitos; si no, la página 1.
export function leerPagina(valor) {
  return /^[1-9]\d{0,5}$/.test(valor ?? '') ? Number(valor) : 1;
}
