import { Link, useSearchParams } from 'react-router';
import { EstadoRemoto } from '../components/EstadoRemoto.jsx';
import { useFetch } from '../hooks/useFetch.js';
import { listarMisCursos } from '../services/cursosInstructor.js';
import {
  ESTADOS_CURSO,
  ETIQUETAS_CATEGORIA,
  ETIQUETAS_ESTADO_CURSO,
  ETIQUETAS_NIVEL,
  etiqueta,
} from '../utils/catalogos.js';

const POR_PAGINA = 10;

const VACIO_POR_ESTADO = {
  borrador: 'No tienes cursos en borrador.',
  publicado: 'No tienes cursos publicados.',
  archivado: 'No tienes cursos archivados.',
};

const COLOR_ESTADO = {
  borrador: 'border-slate-300 bg-slate-100 text-slate-700',
  publicado: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  archivado: 'border-amber-200 bg-amber-50 text-amber-800',
};

const BOTON_SECUNDARIO =
  'inline-flex min-h-11 items-center justify-center rounded-md border border-slate-300 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-slate-900 disabled:cursor-not-allowed disabled:opacity-50';

function leerPagina(valor) {
  return /^[1-9]\d{0,5}$/.test(valor ?? '') ? Number(valor) : 1;
}

function leerEstado(valor) {
  return ESTADOS_CURSO.includes(valor) ? valor : undefined;
}

function cantidad(n, singular, plural) {
  return `${n} ${n === 1 ? singular : plural}`;
}

function mensajeVacio(estado, meta) {
  if (estado) return VACIO_POR_ESTADO[estado];
  if (meta?.total > 0) return 'No hay cursos en esta página.';
  return 'Todavía no creaste cursos.';
}

function TarjetaCurso({ curso }) {
  return (
    <li className="rounded-lg border border-slate-200 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="min-w-0 text-base font-semibold break-words text-slate-900">
          {curso.titulo}
        </h2>
        <span
          className={`rounded-full border px-2 py-0.5 text-xs font-medium ${COLOR_ESTADO[curso.estado] ?? COLOR_ESTADO.borrador}`}
        >
          {etiqueta(ETIQUETAS_ESTADO_CURSO, curso.estado)}
        </span>
      </div>
      <p className="mt-1 text-sm text-slate-600">
        {etiqueta(ETIQUETAS_CATEGORIA, curso.categoria)} · {etiqueta(ETIQUETAS_NIVEL, curso.nivel)}
      </p>
      <p className="mt-1 text-sm text-slate-600">
        {cantidad(curso.totalLecciones, 'lección', 'lecciones')} ·{' '}
        {cantidad(curso.totalInscritos, 'inscrito', 'inscritos')}
      </p>
      <Link
        to={`/instructor/cursos/${curso.id}`}
        aria-label={`Editar ${curso.titulo}`}
        className={`${BOTON_SECUNDARIO} mt-3`}
      >
        Editar
      </Link>
    </li>
  );
}

function Paginacion({ pagina, totalPaginas, alCambiar }) {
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

export default function MisCursosInstructor() {
  const [parametros, setParametros] = useSearchParams();
  const pagina = leerPagina(parametros.get('page'));
  const estado = leerEstado(parametros.get('estado'));
  const { datos, error, cargando, recargar } = useFetch(
    () => listarMisCursos({ page: pagina, limit: POR_PAGINA, estado }),
    [pagina, estado],
  );

  const cursos = datos?.data ?? [];
  const meta = datos?.meta;
  const listo = !cargando && !error;

  // Cambiar el filtro vuelve a la página 1 (sin `page` en la URL).
  function filtrar(evento) {
    const valor = evento.target.value;
    setParametros(valor ? { estado: valor } : {});
  }

  function irAPagina(numero) {
    const siguientes = estado ? { estado } : {};
    if (numero > 1) siguientes.page = String(numero);
    setParametros(siguientes);
  }

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Mis cursos</h1>
        <Link
          to="/instructor/cursos/nuevo"
          className="inline-flex min-h-11 items-center rounded-md bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
        >
          Nuevo curso
        </Link>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <label htmlFor="filtro-estado" className="text-sm font-medium text-slate-700">
          Estado
        </label>
        <select
          id="filtro-estado"
          value={estado ?? ''}
          onChange={filtrar}
          className="min-h-11 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-slate-900"
        >
          <option value="">Todos</option>
          {ESTADOS_CURSO.map((valor) => (
            <option key={valor} value={valor}>
              {ETIQUETAS_ESTADO_CURSO[valor]}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-6">
        <EstadoRemoto
          cargando={cargando}
          error={error}
          vacio={cursos.length === 0}
          mensajeVacio={mensajeVacio(estado, meta)}
          alReintentar={recargar}
        >
          <ul className="flex flex-col gap-3">
            {cursos.map((curso) => (
              <TarjetaCurso key={curso.id} curso={curso} />
            ))}
          </ul>
        </EstadoRemoto>
      </div>

      {listo && meta?.totalPages > 1 && (
        <Paginacion pagina={pagina} totalPaginas={meta.totalPages} alCambiar={irAPagina} />
      )}
    </main>
  );
}
