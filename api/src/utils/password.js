// bcrypt solo usa los primeros 72 bytes: el límite se mide en bytes UTF-8, no en caracteres.
export const passwordNoSuperaBytesBcrypt = (password) => Buffer.byteLength(password, 'utf8') <= 72;

export const MENSAJE_PASSWORD_LARGA = 'La contraseña es demasiado larga';
