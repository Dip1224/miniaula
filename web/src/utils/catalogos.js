// Copia de las listas fijas de la API (`api/src/utils/catalogos.js`) con las etiquetas
// para mostrar. El orden de cada objeto es el orden de las opciones en pantalla.
export const ETIQUETAS_CATEGORIA = Object.freeze({
  programacion: 'Programación',
  diseno: 'Diseño',
  idiomas: 'Idiomas',
  negocios: 'Negocios',
  otros: 'Otros',
});

export const ETIQUETAS_NIVEL = Object.freeze({
  basico: 'Básico',
  intermedio: 'Intermedio',
  avanzado: 'Avanzado',
});

export const ETIQUETAS_ESTADO_CURSO = Object.freeze({
  borrador: 'Borrador',
  publicado: 'Publicado',
  archivado: 'Archivado',
});

export const ETIQUETAS_TIPO_LECCION = Object.freeze({
  contenido: 'Contenido',
  cuestionario: 'Cuestionario',
});

export const ETIQUETAS_ROL = Object.freeze({
  estudiante: 'Estudiante',
  instructor: 'Instructor',
});

export const CATEGORIAS = Object.freeze(Object.keys(ETIQUETAS_CATEGORIA));
export const ROLES = Object.freeze(Object.keys(ETIQUETAS_ROL));
export const NIVELES = Object.freeze(Object.keys(ETIQUETAS_NIVEL));
export const ESTADOS_CURSO = Object.freeze(Object.keys(ETIQUETAS_ESTADO_CURSO));
export const TIPOS_LECCION = Object.freeze(Object.keys(ETIQUETAS_TIPO_LECCION));

// Devuelve la etiqueta de `valor`, o el valor tal cual si no está en la lista.
export function etiqueta(etiquetas, valor) {
  return Object.hasOwn(etiquetas, valor) ? etiquetas[valor] : valor;
}
