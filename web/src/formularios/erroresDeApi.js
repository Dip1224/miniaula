const MENSAJE_SIN_CONEXION = 'No se pudo conectar con el servidor';
const MENSAJE_GENERICO = 'Ocurrió un error inesperado';

function detallesPorCampo(detalles) {
  return Array.isArray(detalles) ? detalles.filter(({ campo }) => campo) : [];
}

export function interpretarErrorDeApi(error) {
  const cuerpo = error?.response?.data?.error;
  if (!cuerpo) {
    return { campos: [], general: error?.response ? MENSAJE_GENERICO : MENSAJE_SIN_CONEXION };
  }

  const campos = detallesPorCampo(cuerpo.details);
  return { campos, general: campos.length > 0 ? null : (cuerpo.message ?? MENSAJE_GENERICO) };
}

// Pone cada error de campo en el formulario (`setError` de React Hook Form), enfoca el primero
// y devuelve el mensaje general que debe mostrarse aparte, o null si no hay.
// `camposPorCodigo` manda a un campo los errores que la API reporta sin detalles
// (p. ej. `{ EMAIL_DUPLICADO: 'email' }`) en vez de dejarlos como mensaje general.
export function aplicarErroresDeApi(error, setError, camposPorCodigo = {}) {
  const { campos, general } = interpretarErrorDeApi(error);
  campos.forEach(({ campo, mensaje }, indice) => {
    setError(campo, { type: 'servidor', message: mensaje }, { shouldFocus: indice === 0 });
  });

  const codigo = error?.response?.data?.error?.code;
  if (general && Object.hasOwn(camposPorCodigo, codigo)) {
    setError(
      camposPorCodigo[codigo],
      { type: 'servidor', message: general },
      { shouldFocus: true },
    );
    return null;
  }
  return general;
}
