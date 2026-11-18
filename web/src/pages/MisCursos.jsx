import { Link, useSearchParams } from 'react-router';
import { BarraProgreso } from '../components/BarraProgreso.jsx';
import { EstadoRemoto } from '../components/EstadoRemoto.jsx';
import { BOTON_SECUNDARIO } from '../components/estilos.js';
import { InsigniaEstado } from '../components/InsigniaEstado.jsx';
import { Paginacion } from '../components/Paginacion.jsx';
import { BOTON_PRIMARIO } from '../formularios/atributos.js';
import { useFetch } from '../hooks/useFetch.js';
import { textoDeAvance } from '../routes/rutasEstudiante.js';
import { listarMisInscripciones } from '../services/inscripciones.js';
import { ETIQUETAS_CATEGORIA, ETIQUETAS_NIVEL, etiqueta } from '../utils/catalogos.js';
import { cantidad } from '../utils/formato.js';
import { leerPagina } from '../utils/paginacion.js';

const POR_PAGINA = 10;

function TarjetaInscripcion({ inscripcion }) {
  const { curso, porcentaje, completado } = inscripcion;
  const accion = textoDeAvance(inscripcion);
  return (
    <li className="rounded-lg border border-slate-200 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="min-w-0 text-base font-semibold break-words text-slate-900">
          {curso.titulo}
        </h2>
        <div className="flex flex-wrap gap-2">
          {curso.estado === 'archivado' && <InsigniaEstado estado={curso.estado} />}
          {completado && (
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">
              Completado
            </span>
          )}
        </div>
      </div>
      <p className="mt-1 text-sm text-slate-600">
        {etiqueta(ETIQUETAS_CATEGORIA, curso.categoria)} · {etiqueta(ETIQUETAS_NIVEL, curso.nivel)}
      </p>
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
        <div className="min-w-0 flex-1">
          <p className="mb-1 text-sm text-slate-600">
            {cantidad(curso.totalLecciones, 'lección', 'lecciones')} · {porcentaje} %
          </p>
          <BarraProgreso porcentaje={porcentaje} etiqueta={`Avance en ${curso.titulo}`} />
        </div>
        <Link
          to={`/cursos/${curso.id}`}
          aria-label={`${accion} ${curso.titulo}`}
          className={BOTON_SECUNDARIO}
        >
          {accion}
        </Link>
      </div>
    </li>
  );
}

function Vacio({ meta }) {
  if (meta?.total > 0) return <p className="text-slate-700">No hay cursos en esta página.</p>;
  return (
    <div className="flex flex-col items-start gap-3 text-slate-700">
      <p>Todavía no te inscribiste en ningún curso.</p>
      <Link to="/cursos" className={BOTON_PRIMARIO}>
        Ver el catálogo
      </Link>
    </div>
  );
}

export default function MisCursos() {
  const [parametros, setParametros] = useSearchParams();
  const pagina = leerPagina(parametros.get('page'));
  const { datos, error, cargando, recargar } = useFetch(
    () => listarMisInscripciones({ page: pagina, limit: POR_PAGINA }),
    [pagina],
  );

  const inscripciones = datos?.data ?? [];
  const meta = datos?.meta;
  const listo = !cargando && !error;

  const irAPagina = (numero) => setParametros(numero > 1 ? { page: String(numero) } : {});

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Mis cursos</h1>
      {listo && meta?.total > 0 && (
        <p className="mt-1 text-sm text-slate-600">
          {cantidad(meta.total, 'curso inscrito', 'cursos inscritos')}
        </p>
      )}

      <div className="mt-6">
        <EstadoRemoto cargando={cargando} error={error} alReintentar={recargar}>
          {inscripciones.length === 0 ? (
            <Vacio meta={meta} />
          ) : (
            <ul className="flex flex-col gap-3">
              {inscripciones.map((inscripcion) => (
                <TarjetaInscripcion key={inscripcion.id} inscripcion={inscripcion} />
              ))}
            </ul>
          )}
        </EstadoRemoto>
      </div>

      {listo && meta?.totalPages > 1 && (
        <Paginacion pagina={pagina} totalPaginas={meta.totalPages} alCambiar={irAPagina} />
      )}
    </main>
  );
}
