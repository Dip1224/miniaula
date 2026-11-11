function base64url(objeto) {
  const bytes = new TextEncoder().encode(JSON.stringify(objeto));
  const binario = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');
  return btoa(binario).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

export function tokenDePrueba(payload) {
  return `${base64url({ alg: 'HS256', typ: 'JWT' })}.${base64url(payload)}.firma-de-prueba`;
}

export function usuarioDePrueba(cambios = {}) {
  return {
    id: 1,
    nombre: 'Ana Prueba',
    email: 'ana@prueba.test',
    rol: 'estudiante',
    creadoEn: '2026-11-10T14:00:00.000Z',
    ...cambios,
  };
}

export function sesionDePrueba({
  usuario = usuarioDePrueba(),
  venceEn = Date.now() + 3_600_000,
} = {}) {
  const token = tokenDePrueba({
    sub: String(usuario.id),
    rol: usuario.rol,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(venceEn / 1000),
  });
  return { token, usuario };
}
