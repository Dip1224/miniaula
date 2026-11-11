export const ROLES = Object.freeze(['estudiante', 'instructor']);

export function esRolValido(rol) {
  return ROLES.includes(rol);
}
