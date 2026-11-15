import { interpretarErrorDeApi } from '../formularios/erroresDeApi.js';

const CAJA = 'rounded-lg border px-4 py-3 text-sm break-words sm:text-base';

function mensajeDeError(error) {
  if (typeof error === 'string') return error;
  return interpretarErrorDeApi(error).general ?? 'Ocurrió un error inesperado';
}

// Muestra la carga, el error (con "Reintentar" si hay `alReintentar`), el vacío o los hijos,
// en ese orden de prioridad.
export function EstadoRemoto({ cargando, error, vacio, mensajeVacio, alReintentar, children }) {
  if (cargando) {
    return (
      <p
        role="status"
        aria-live="polite"
        className={`${CAJA} border-slate-200 bg-slate-50 text-slate-700`}
      >
        Cargando…
      </p>
    );
  }
  if (error) {
    return (
      <div
        role="alert"
        className={`${CAJA} flex flex-wrap items-center justify-between gap-3 border-red-200 bg-red-50 text-red-800`}
      >
        <p>{mensajeDeError(error)}</p>
        {alReintentar && (
          <button
            type="button"
            onClick={alReintentar}
            className="inline-flex min-h-11 items-center rounded-md border border-red-300 bg-white px-4 font-medium text-red-800 hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-red-800"
          >
            Reintentar
          </button>
        )}
      </div>
    );
  }
  if (vacio) {
    return <p className={`${CAJA} border-slate-200 bg-slate-50 text-slate-700`}>{mensajeVacio}</p>;
  }
  return children;
}
