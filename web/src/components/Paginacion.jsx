import { BOTON_SECUNDARIO } from './estilos.js';

export function Paginacion({ pagina, totalPaginas, alCambiar }) {
  return (
    <nav aria-label="Paginación" className="mt-6 flex items-center justify-between gap-2">
      <button
        type="button"
        className={BOTON_SECUNDARIO}
        disabled={pagina <= 1}
        onClick={() => alCambiar(pagina - 1)}
      >
        Anterior
      </button>
      <p className="text-sm text-slate-600">
        Página {pagina} de {totalPaginas}
      </p>
      <button
        type="button"
        className={BOTON_SECUNDARIO}
        disabled={pagina >= totalPaginas}
        onClick={() => alCambiar(pagina + 1)}
      >
        Siguiente
      </button>
    </nav>
  );
}
