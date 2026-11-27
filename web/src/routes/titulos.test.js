import { describe, expect, it } from 'vitest';
import { tituloDeRuta } from './titulos.js';

describe('tituloDeRuta', () => {
  it.each([
    ['/', 'Inicio · MiniAula'],
    ['/login', 'Ingresar · MiniAula'],
    ['/registro', 'Crear cuenta · MiniAula'],
    ['/cursos', 'Cursos disponibles · MiniAula'],
    ['/cursos/3', 'Detalle del curso · MiniAula'],
    ['/perfil', 'Mi perfil · MiniAula'],
    ['/mis-cursos', 'Mis cursos · MiniAula'],
    ['/cursos/3/lecciones/7', 'Lección · MiniAula'],
    ['/instructor/cursos', 'Mis cursos como instructor · MiniAula'],
    ['/instructor/cursos/nuevo', 'Nuevo curso · MiniAula'],
    ['/instructor/cursos/3', 'Editar curso · MiniAula'],
    ['/instructor/cursos/3/panel', 'Panel del curso · MiniAula'],
    ['/instructor/cursos/3/lecciones/nueva', 'Nueva lección · MiniAula'],
    ['/instructor/cursos/3/lecciones/7', 'Editar lección · MiniAula'],
    ['/instructor/cursos/3/lecciones/7/preguntas', 'Preguntas del cuestionario · MiniAula'],
  ])('%s → %s', (ruta, titulo) => {
    expect(tituloDeRuta(ruta)).toBe(titulo);
  });

  it('una barra final da el mismo título', () => {
    expect(tituloDeRuta('/cursos/')).toBe('Cursos disponibles · MiniAula');
  });

  it('una ruta desconocida dice que la página no existe', () => {
    expect(tituloDeRuta('/no-existe')).toBe('Página no encontrada · MiniAula');
    expect(tituloDeRuta('/instructor/otra')).toBe('Página no encontrada · MiniAula');
  });
});
