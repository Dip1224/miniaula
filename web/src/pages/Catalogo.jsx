import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { EstadoRemoto } from '../components/EstadoRemoto.jsx';
import { BOTON_SECUNDARIO } from '../components/estilos.js';
import { Paginacion } from '../components/Paginacion.jsx';
import { BOTON_PRIMARIO } from '../formularios/atributos.js';
import { useFetch } from '../hooks/useFetch.js';
import { listarCursos } from '../services/catalogo.js';
import { CATEGORIAS, ETIQUETAS_CATEGORIA, ETIQUETAS_NIVEL, etiqueta } from '../utils/catalogos.js';
import { cantidad } from '../utils/formato.js';
import { leerPagina } from '../utils/paginacion.js';

const POR_PAGINA = 9;
const LARGO_MAXIMO_BUSQUEDA = 100;

const FILTROS = [
  { valor: undefined, texto: 'Todas' },
  ...CATEGORIAS.map((valor) => ({ valor, texto: ETIQUETAS_CATEGORIA[valor] })),
];

function leerCategoria(valor) {
  return CATEGORIAS.includes(valor) ? valor : undefined;
}

function leerBusqueda(valor) {
  return (valor ?? '').trim().slice(0, LARGO_MAXIMO_BUSQUEDA) || undefined;
}

function aParametros({ q, categoria, page }) {
  const parametros = {};
  if (q) parametros.q = q;
  if (categoria) parametros.categoria = categoria;
  if (page > 1) parametros.page = String(page);
  return parametros;
}

function mensajeVacio({ q, categoria }, meta) {
  if (meta?.total > 0) return 'No hay cursos en esta página.';
  if (q || categoria) return 'No encontramos cursos con esa búsqueda o ese filtro.';
  return 'Todavía no hay cursos publicados.';
}

function FormularioBusqueda({ valorInicial, alBuscar }) {
  const [texto, setTexto] = useState(valorInicial ?? '');

  function enviar(evento) {
    evento.preventDefault();
    alBuscar(leerBusqueda(texto));
  }

  return (
    <form role="search" onSubmit={enviar} className="flex flex-wrap gap-2">
      <label htmlFor="busqueda-cursos" className="sr-only">
        Buscar cursos por título
      </label>
      <input
        id="busqueda-cursos"
        type="search"
        value={texto}
        maxLength={LARGO_MAXIMO_BUSQUEDA}
        onChange={(evento) => setTexto(evento.target.value)}
        placeholder="Buscar cursos por título…"
        className="min-h-11 min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-slate-900"
      />
      <button type="submit" className={BOTON_PRIMARIO}>
        Buscar
      </button>
    </form>
  );
}

function FiltroCategorias({ actual, alElegir }) {
  return (
    <div role="group" aria-label="Categoría" className="flex flex-wrap gap-2">
      {FILTROS.map(({ valor, texto }) => {
        const activo = valor === actual;
        return (
          <button
            key={texto}
            type="button"
            aria-pressed={activo}
            onClick={() => alElegir(valor)}
            className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm focus-visible:outline-2 focus-visible:outline-slate-900 ${
              activo
                ? 'border-blue-600 bg-blue-50 font-semibold text-slate-900'
                : 'border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {texto}
          </button>
        );
      })}
    </div>
  );
}

function TarjetaCurso({ curso }) {
  return (
    // Sin `min-w-0` una palabra larga sin espacios ensancha la columna de la cuadrícula.
    <li className="flex min-w-0 flex-col rounded-lg border border-slate-200 p-4">
      <h2 className="text-base font-semibold break-words text-slate-900">{curso.titulo}</h2>
      <p className="mt-1 text-sm text-slate-600">
        {etiqueta(ETIQUETAS_CATEGORIA, curso.categoria)} · {etiqueta(ETIQUETAS_NIVEL, curso.nivel)}
      </p>
      <p className="mt-1 text-sm text-slate-600">
        {cantidad(curso.totalLecciones, 'lección', 'lecciones')}
      </p>
      {curso.descripcion && (
        <p className="mt-2 line-clamp-2 text-sm break-words text-slate-700">{curso.descripcion}</p>
      )}
      <Link
        to={`/cursos/${curso.id}`}
        aria-label={`Ver curso ${curso.titulo}`}
        className={`${BOTON_SECUNDARIO} mt-4 self-start`}
      >
        Ver curso
      </Link>
    </li>
  );
}

export default function Catalogo() {
  const [parametros, setParametros] = useSearchParams();
  const pagina = leerPagina(parametros.get('page'));
  const categoria = leerCategoria(parametros.get('categoria'));
  const q = leerBusqueda(parametros.get('q'));
  const { datos, error, cargando, recargar } = useFetch(
    () => listarCursos({ page: pagina, limit: POR_PAGINA, categoria, q }),
    [pagina, categoria, q],
  );

  const cursos = datos?.data ?? [];
  const meta = datos?.meta;
  const listo = !cargando && !error;

  // Buscar o cambiar de categoría vuelve a la página 1 (sin `page` en la URL).
  const buscar = (nuevaBusqueda) => setParametros(aParametros({ q: nuevaBusqueda, categoria }));
  const filtrar = (nuevaCategoria) => setParametros(aParametros({ q, categoria: nuevaCategoria }));
  const irAPagina = (numero) => setParametros(aParametros({ q, categoria, page: numero }));

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10">
      <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Cursos disponibles</h1>

      <div className="mt-6 flex flex-col gap-4">
        {/* Con `key`, si la URL cambia la búsqueda (atrás/adelante) el campo se reinicia con ella. */}
        <FormularioBusqueda key={q ?? ''} valorInicial={q} alBuscar={buscar} />
        <FiltroCategorias actual={categoria} alElegir={filtrar} />
      </div>

      <div className="mt-6">
        <EstadoRemoto
          cargando={cargando}
          error={error}
          vacio={cursos.length === 0}
          mensajeVacio={mensajeVacio({ q, categoria }, meta)}
          alReintentar={recargar}
        >
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
