import { Link } from 'react-router';
import { BarraProgreso } from './BarraProgreso.jsx';

const ETIQUETA_ESTADO = {
  completada: 'Completada',
  disponible: 'Disponible',
  bloqueada: 'Bloqueada',
};

const COLOR_ESTADO = {
  completada: 'text-emerald-700',
  disponible: 'text-blue-700',
  bloqueada: 'text-slate-600',
};

function Candado() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      className="size-4 shrink-0"
    >
      <path
        fillRule="evenodd"
        d="M10 1a4.5 4.5 0 0 0-4.5 4.5V9H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-.5V5.5A4.5 4.5 0 0 0 10 1Zm3 8V5.5a3 3 0 1 0-6 0V9h6Z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function ContenidoItem({ leccion }) {
  return (
    <>
      <span className="min-w-0 break-words">
        {leccion.orden}. {leccion.titulo}
      </span>
      <span
        className={`flex shrink-0 items-center gap-1 text-xs font-medium ${COLOR_ESTADO[leccion.estado] ?? ''}`}
      >
        {leccion.estado === 'bloqueada' && <Candado />}
        {ETIQUETA_ESTADO[leccion.estado] ?? leccion.estado}
      </span>
    </>
  );
}

const FILA = 'flex min-h-11 items-center justify-between gap-2 rounded-md px-3 py-2 text-sm';

// Temario del estudiante con su avance. Las lecciones bloqueadas no tienen enlace.
export function TemarioProgreso({ progreso, leccionActualId }) {
  return (
    <nav aria-label="Temario del curso">
      <h2 className="text-base font-semibold break-words text-slate-900">{progreso.titulo}</h2>
      <p className="mt-2 mb-1 text-sm text-slate-600">{progreso.porcentaje} % completado</p>
      <BarraProgreso porcentaje={progreso.porcentaje} etiqueta={`Avance en ${progreso.titulo}`} />
      <ol className="mt-4 flex flex-col gap-1">
        {progreso.lecciones.map((leccion) => {
          const actual = leccion.id === leccionActualId;
          const resaltado = actual ? 'bg-slate-100 font-semibold text-slate-900' : 'text-slate-700';
          return (
            <li key={leccion.id}>
              {leccion.estado === 'bloqueada' ? (
                <span
                  aria-current={actual ? 'page' : undefined}
                  className={`${FILA} ${resaltado} cursor-not-allowed`}
                >
                  <ContenidoItem leccion={leccion} />
                </span>
              ) : (
                <Link
                  to={`/cursos/${progreso.cursoId}/lecciones/${leccion.id}`}
                  aria-current={actual ? 'page' : undefined}
                  className={`${FILA} ${resaltado} hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-slate-900`}
                >
                  <ContenidoItem leccion={leccion} />
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
