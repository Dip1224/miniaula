import { matchPath } from 'react-router';

const SITIO = 'MiniAula';

const TITULOS = [
  ['/', 'Inicio'],
  ['/login', 'Ingresar'],
  ['/registro', 'Crear cuenta'],
  ['/cursos', 'Cursos disponibles'],
  ['/cursos/:id', 'Detalle del curso'],
  ['/perfil', 'Mi perfil'],
  ['/mis-cursos', 'Mis cursos'],
  ['/cursos/:cursoId/lecciones/:id', 'Lección'],
  ['/instructor/cursos', 'Mis cursos como instructor'],
  ['/instructor/cursos/nuevo', 'Nuevo curso'],
  ['/instructor/cursos/:id', 'Editar curso'],
  ['/instructor/cursos/:id/panel', 'Panel del curso'],
  ['/instructor/cursos/:cursoId/lecciones/nueva', 'Nueva lección'],
  ['/instructor/cursos/:cursoId/lecciones/:id', 'Editar lección'],
  ['/instructor/cursos/:cursoId/lecciones/:id/preguntas', 'Preguntas del cuestionario'],
];

export function tituloDeRuta(pathname) {
  const encontrado = TITULOS.find(([patron]) => matchPath(patron, pathname));
  return `${encontrado ? encontrado[1] : 'Página no encontrada'} · ${SITIO}`;
}
