export const CLAVE_SESION = 'miniaula:sesion';

const ROLES = ['estudiante', 'instructor'];
const CAMPOS_USUARIO = ['creadoEn', 'email', 'id', 'nombre', 'rol'];
const SIN_SESION = Object.freeze({ sesion: null, descartada: false });

function esObjeto(valor) {
  return valor !== null && typeof valor === 'object' && !Array.isArray(valor);
}

function tieneCamposExactos(usuario) {
  const campos = Object.keys(usuario).sort();
  return campos.length === CAMPOS_USUARIO.length && campos.every((c, i) => c === CAMPOS_USUARIO[i]);
}

function esTextoEntre(valor, minimo, maximo) {
  return typeof valor === 'string' && valor.length >= minimo && valor.length <= maximo;
}

export function esUsuarioValido(usuario) {
  if (!esObjeto(usuario) || !tieneCamposExactos(usuario)) {
    return false;
  }
  const { id, nombre, email, rol, creadoEn } = usuario;
  return (
    Number.isInteger(id) &&
    id > 0 &&
    esTextoEntre(nombre, 2, 80) &&
    esTextoEntre(email, 3, 254) &&
    email.includes('@') &&
    ROLES.includes(rol) &&
    typeof creadoEn === 'string' &&
    !Number.isNaN(Date.parse(creadoEn))
  );
}

function decodificarBase64Url(texto) {
  const base64 = texto.replaceAll('-', '+').replaceAll('_', '/');
  const relleno = '='.repeat((4 - (base64.length % 4)) % 4);
  const binario = atob(base64 + relleno);
  return new TextDecoder().decode(Uint8Array.from(binario, (letra) => letra.charCodeAt(0)));
}

function leerPayload(token) {
  const partes = typeof token === 'string' ? token.split('.') : [];
  if (partes.length !== 3) {
    return null;
  }
  try {
    const payload = JSON.parse(decodificarBase64Url(partes[1]));
    return esObjeto(payload) ? payload : null;
  } catch {
    return null;
  }
}

export function vencimientoDe(token) {
  const exp = leerPayload(token)?.exp;
  return Number.isFinite(exp) ? exp * 1000 : null;
}

export function esSesionValida(sesion, ahora = Date.now()) {
  if (!esObjeto(sesion)) {
    return false;
  }
  const { token, usuario } = sesion;
  const payload = leerPayload(token);
  const vence = vencimientoDe(token);
  return (
    payload !== null &&
    vence !== null &&
    vence > ahora &&
    esUsuarioValido(usuario) &&
    payload.sub === String(usuario.id) &&
    payload.rol === usuario.rol
  );
}

function interpretar(texto) {
  try {
    return JSON.parse(texto);
  } catch {
    return null;
  }
}

function almacenPorDefecto() {
  return globalThis.localStorage;
}

export function revisarSesion({ almacen, ahora = Date.now() } = {}) {
  try {
    const destino = almacen ?? almacenPorDefecto();
    const texto = destino.getItem(CLAVE_SESION);
    if (texto === null) {
      return SIN_SESION;
    }
    const sesion = interpretar(texto);
    if (esSesionValida(sesion, ahora)) {
      return { sesion: { token: sesion.token, usuario: sesion.usuario }, descartada: false };
    }
    destino.removeItem(CLAVE_SESION);
    return { sesion: null, descartada: true };
  } catch {
    return SIN_SESION;
  }
}

export function leerSesion(opciones) {
  return revisarSesion(opciones).sesion;
}

export function guardarSesion(sesion, { almacen } = {}) {
  try {
    (almacen ?? almacenPorDefecto()).setItem(CLAVE_SESION, JSON.stringify(sesion));
  } catch {
    return;
  }
}

export function borrarSesion({ almacen } = {}) {
  try {
    (almacen ?? almacenPorDefecto()).removeItem(CLAVE_SESION);
  } catch {
    return;
  }
}
