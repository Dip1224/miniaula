const RUTA_INICIAL = { estudiante: '/cursos', instructor: '/instructor/cursos' };

const ENLACES_INVITADO = [
  { to: '/cursos', texto: 'Catálogo' },
  { to: '/login', texto: 'Ingresar' },
  { to: '/registro', texto: 'Crear cuenta' },
];

const ENLACES_POR_ROL = {
  estudiante: [
    { to: '/cursos', texto: 'Catálogo' },
    { to: '/mis-cursos', texto: 'Mis cursos' },
    { to: '/perfil', texto: 'Perfil' },
  ],
  instructor: [
    { to: '/instructor/cursos', texto: 'Mis cursos' },
    { to: '/perfil', texto: 'Perfil' },
  ],
};

export function decidirAcceso(usuario, roles) {
  if (!usuario) {
    return 'login';
  }
  if (roles && !roles.includes(usuario.rol)) {
    return 'sin-permiso';
  }
  return 'permitir';
}

// Adónde va quien acaba de iniciar sesión: a la pantalla que lo mandó a login (`desde`,
// que arma RutaProtegida) o, si no hay, a la de inicio de su rol.
export function destinoTrasSesion(usuario, desde) {
  const { pathname, search = '', hash = '' } = desde ?? {};
  if (typeof pathname === 'string' && pathname.startsWith('/')) {
    return `${pathname}${search}${hash}`;
  }
  return RUTA_INICIAL[usuario.rol];
}

export function enlacesDeNavbar(usuario) {
  return usuario ? ENLACES_POR_ROL[usuario.rol] : ENLACES_INVITADO;
}

// Dentro de una lección (`/cursos/:cursoId/lecciones/:id`) el estudiante ya no está en el
// catálogo: ahí `end` hace que «Catálogo» (`/cursos`) no cuente como activo por ser prefijo.
export function esRutaDeLeccion(pathname) {
  return /^\/cursos\/[^/]+\/lecciones(\/|$)/.test(pathname);
}
