import { describe, expect, it } from 'vitest';
import { decidirAcceso, destinoTrasSesion, enlacesDeNavbar, esRutaDeLeccion } from './acceso.js';

const estudiante = { id: 1, rol: 'estudiante' };
const instructor = { id: 2, rol: 'instructor' };

describe('decidirAcceso', () => {
  it('sin usuario manda a login', () => {
    expect(decidirAcceso(null, ['instructor'])).toBe('login');
    expect(decidirAcceso(null)).toBe('login');
  });

  it('un estudiante en una ruta de instructor no tiene permiso', () => {
    expect(decidirAcceso(estudiante, ['instructor'])).toBe('sin-permiso');
  });

  it('un estudiante en una ruta solo de sesión pasa', () => {
    expect(decidirAcceso(estudiante)).toBe('permitir');
  });

  it('un instructor en una ruta de instructor pasa', () => {
    expect(decidirAcceso(instructor, ['instructor'])).toBe('permitir');
  });
});

describe('destinoTrasSesion', () => {
  it('manda a cada rol a su pantalla de inicio', () => {
    expect(destinoTrasSesion(estudiante)).toBe('/cursos');
    expect(destinoTrasSesion(instructor)).toBe('/instructor/cursos');
  });

  it('vuelve a la pantalla que mandó a login, con su query y hash', () => {
    const desde = { pathname: '/perfil', search: '?x=1', hash: '#a' };
    expect(destinoTrasSesion(estudiante, desde)).toBe('/perfil?x=1#a');
    expect(destinoTrasSesion(instructor, { pathname: '/perfil' })).toBe('/perfil');
  });

  it.each([null, {}, { pathname: 'https://otro.test' }, { pathname: 5 }])(
    'ignora un desde inservible (%j)',
    (desde) => {
      expect(destinoTrasSesion(instructor, desde)).toBe('/instructor/cursos');
    },
  );
});

describe('enlacesDeNavbar', () => {
  const textos = (usuario) => enlacesDeNavbar(usuario).map(({ texto }) => texto);

  it('el invitado ve catálogo, ingresar y crear cuenta', () => {
    expect(textos(null)).toEqual(['Catálogo', 'Ingresar', 'Crear cuenta']);
  });

  it('el estudiante ve catálogo, sus cursos y perfil', () => {
    expect(enlacesDeNavbar(estudiante)).toEqual([
      { to: '/cursos', texto: 'Catálogo' },
      { to: '/mis-cursos', texto: 'Mis cursos' },
      { to: '/perfil', texto: 'Perfil' },
    ]);
  });

  it('el instructor ve sus cursos de instructor y perfil, sin catálogo', () => {
    expect(enlacesDeNavbar(instructor)).toEqual([
      { to: '/instructor/cursos', texto: 'Mis cursos' },
      { to: '/perfil', texto: 'Perfil' },
    ]);
  });
});

describe('esRutaDeLeccion', () => {
  it.each([
    ['/cursos/7/lecciones/31', true],
    ['/cursos/7/lecciones', true],
    ['/cursos', false],
    ['/cursos/7', false],
    ['/mis-cursos', false],
    ['/instructor/cursos/7/lecciones/31', false],
  ])('%s → %s', (ruta, esperado) => {
    expect(esRutaDeLeccion(ruta)).toBe(esperado);
  });
});
