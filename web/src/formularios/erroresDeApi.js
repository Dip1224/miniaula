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

// Pone cada error de campo en el formulario (`setError` de React Hook Form) y
// devuelve el mensaje general que debe mostrarse aparte, o null si no hay.
export function aplicarErroresDeApi(error, setError) {
  const { campos, general } = interpretarErrorDeApi(error);
  for (const { campo, mensaje } of campos) {
    setError(campo, { type: 'servidor', message: mensaje });
  }
  return general;
}
