export function decidirAcceso(usuario, roles) {
  if (!usuario) {
    return 'login';
  }
  if (roles && !roles.includes(usuario.rol)) {
    return 'sin-permiso';
  }
  return 'permitir';
}
