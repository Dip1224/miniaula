import { useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { Cuestionario } from '../components/Cuestionario.jsx';
import { EstadoRemoto } from '../components/EstadoRemoto.jsx';
import { TemarioProgreso } from '../components/TemarioProgreso.jsx';
import { interpretarErrorDeApi } from '../formularios/erroresDeApi.js';
import { BOTON_PRIMARIO, ENLACE } from '../formularios/atributos.js';
import { useFetch } from '../hooks/useFetch.js';
import {
  completarLeccion,
  obtenerLeccion,
  obtenerProgreso,
  rendirCuestionario,
} from '../services/aprendizaje.js';
import { ETIQUETAS_TIPO_LECCION, etiqueta } from '../utils/catalogos.js';
import { esIdValido } from '../utils/ids.js';
import NoEncontrada from './NoEncontrada.jsx';

const CAJA = 'rounded-lg border px-4 py-3 text-sm break-words';
const CAJA_ERROR = `${CAJA} border-red-200 bg-red-50 text-red-800`;
const CAJA_OK = `${CAJA} border-emerald-200 bg-emerald-50 text-emerald-800`;
const TITULO = 'min-w-0 text-2xl font-bold break-words text-slate-900 sm:text-3xl';
// Botón que lleva a otra lección: un título sin espacios se parte en vez de ensanchar la página.
const BOTON_LECCION = `py-2 wrap-anywhere ${BOTON_PRIMARIO}`;

function codigoDe(error) {
  return error?.response?.data?.error?.code;
}

function estaBloqueada(error) {
  return codigoDe(error) === 'LECCION_BLOQUEADA';
}

function noExiste(error) {
  return error?.response?.status === 404;
}

function tienePantallaPropia(error) {
  return estaBloqueada(error) || noExiste(error);
}

function rutaLeccion(cursoId, id) {
  return `/cursos/${cursoId}/lecciones/${id}`;
}

function porOrden(lecciones) {
  return [...lecciones].sort((a, b) => a.orden - b.orden);
}

// La lección que sigue por `orden`, solo si ya se puede abrir.
function siguienteAbierta(progreso, orden) {
  const siguiente = porOrden(progreso?.lecciones ?? []).find((l) => l.orden > orden);
  return siguiente && siguiente.estado !== 'bloqueada' ? siguiente : null;
}

function primeraDisponible(progreso) {
  return porOrden(progreso?.lecciones ?? []).find((l) => l.estado === 'disponible') ?? null;
}

function CabeceraLeccion({ leccion }) {
  return (
    <>
      <p className="text-sm text-slate-600">
        Lección {leccion.orden} · {etiqueta(ETIQUETAS_TIPO_LECCION, leccion.tipo)}
      </p>
      <h1 className={`mt-1 ${TITULO}`}>{leccion.titulo}</h1>
    </>
  );
}

function LeccionContenido({ leccion, progreso, alCompletar }) {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);
  const [resultado, setResultado] = useState(null);
  const enCurso = useRef(false);

  async function completar() {
    if (enCurso.current) return;
    enCurso.current = true;
    setEnviando(true);
    setError(null);
    try {
      setResultado(await completarLeccion(leccion.id));
      alCompletar();
    } catch (falla) {
      setError(interpretarErrorDeApi(falla).general);
    } finally {
      enCurso.current = false;
      setEnviando(false);
    }
  }

  const completada = leccion.completada || resultado !== null;
  const siguiente = completada ? siguienteAbierta(progreso, leccion.orden) : null;

  return (
    <article>
      <CabeceraLeccion leccion={leccion} />
      {leccion.contenido && (
        <p className="mt-6 whitespace-pre-line break-words text-slate-800">{leccion.contenido}</p>
      )}
      {leccion.videoUrl && (
        <p className="mt-4">
          <a href={leccion.videoUrl} target="_blank" rel="noopener noreferrer" className={ENLACE}>
            Ver el video (se abre en otra pestaña)
          </a>
        </p>
      )}
      <div className="mt-8 flex flex-col items-start gap-3">
        {completada ? (
          <p className={CAJA_OK}>Completada</p>
        ) : (
          <button type="button" className={BOTON_PRIMARIO} disabled={enviando} onClick={completar}>
            {enviando ? 'Marcando…' : 'Marcar como completada'}
          </button>
        )}
        {error && (
          <p role="alert" className={CAJA_ERROR}>
            {error}
          </p>
        )}
        {resultado?.cursoCompletado && (
          <p role="status" className={CAJA_OK}>
            ¡Terminaste el curso! Completaste todas sus lecciones.
          </p>
        )}
        {siguiente && (
          <Link to={rutaLeccion(progreso.cursoId, siguiente.id)} className={BOTON_LECCION}>
            Siguiente lección: {siguiente.titulo}
          </Link>
        )}
      </div>
    </article>
  );
}

// Estado del estudiante en el cuestionario. El formulario para rendirlo va debajo.
function CabeceraCuestionario({ leccion }) {
  const datos = [
    ['Nota mínima', leccion.notaMinima],
    ['Intentos usados', leccion.intentos],
    ['Intentos restantes', leccion.intentosRestantes],
    ['Mejor nota', leccion.mejorNota ?? '—'],
    ['Estado', leccion.aprobado ? 'Aprobado' : 'No aprobado'],
  ];
  return (
    <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
      {datos.map(([termino, valor]) => (
        <div key={termino} className="rounded-lg border border-slate-200 px-4 py-3">
          <dt className="text-xs text-slate-600">{termino}</dt>
          <dd className="mt-1 text-base font-semibold text-slate-900">{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

// La lección se recarga después de rendir sin desmontar el cuestionario, que conserva el resultado en pantalla.
function LeccionCuestionario({ leccion, progreso, alRendir }) {
  const siguiente = leccion.aprobado ? siguienteAbierta(progreso, leccion.orden) : null;
  return (
    <article>
      <CabeceraLeccion leccion={leccion} />
      <CabeceraCuestionario leccion={leccion} />
      <div className="mt-8">
        <Cuestionario
          leccion={leccion}
          enviar={(respuestas) => rendirCuestionario(leccion.id, respuestas)}
          alRendir={alRendir}
        />
      </div>
      {siguiente && (
        <Link to={rutaLeccion(progreso.cursoId, siguiente.id)} className={`mt-6 ${BOTON_LECCION}`}>
          Siguiente lección: {siguiente.titulo}
        </Link>
      )}
    </article>
  );
}

function LeccionBloqueada({ error, progreso }) {
  const disponible = primeraDisponible(progreso);
  return (
    <article>
      <h1 className={TITULO}>Lección bloqueada</h1>
      <p role="alert" className={`mt-4 ${CAJA_ERROR}`}>
        {interpretarErrorDeApi(error).general}
      </p>
      {disponible && (
        <Link to={rutaLeccion(progreso.cursoId, disponible.id)} className={`mt-6 ${BOTON_LECCION}`}>
          Ir a «{disponible.titulo}»
        </Link>
      )}
    </article>
  );
}

function SinSalida({ titulo, texto, ruta, accion }) {
  return (
    <>
      <h1 className={TITULO}>{titulo}</h1>
      <p className="mt-4 text-slate-600">{texto}</p>
      <Link to={ruta} className={`mt-6 ${BOTON_PRIMARIO}`}>
        {accion}
      </Link>
    </>
  );
}

// Al recargar se sigue mostrando lo que ya estaba, sin volver a "Cargando…".
function primeraCarga({ cargando, datos }) {
  return cargando && !datos;
}

// Carga o error: la pantalla conserva un título mientras no puede mostrar la lección.
function LeccionPendiente({ cargando, error, alReintentar }) {
  return (
    <>
      <h1 className={`mb-6 ${TITULO}`}>Lección</h1>
      <EstadoRemoto cargando={cargando} error={error} alReintentar={alReintentar} />
    </>
  );
}

function CuerpoLeccion({ leccion, progreso, alCompletar }) {
  const { datos, error, recargar } = leccion;
  if (estaBloqueada(error)) {
    return <LeccionBloqueada error={error} progreso={progreso.datos} />;
  }
  if (noExiste(error)) {
    return (
      <SinSalida
        titulo="Lección no encontrada"
        texto="La lección no existe o ya no está disponible."
        ruta="/mis-cursos"
        accion="Ir a Mis cursos"
      />
    );
  }
  if (error || primeraCarga(leccion)) {
    return (
      <LeccionPendiente cargando={primeraCarga(leccion)} error={error} alReintentar={recargar} />
    );
  }
  return (
    <>
      {datos?.tipo === 'cuestionario' && (
        <LeccionCuestionario leccion={datos} progreso={progreso.datos} alRendir={alCompletar} />
      )}
      {datos?.tipo === 'contenido' && (
        <LeccionContenido leccion={datos} progreso={progreso.datos} alCompletar={alCompletar} />
      )}
    </>
  );
}

function Leccion({ cursoId, id }) {
  const progreso = useFetch(() => obtenerProgreso(cursoId), [cursoId]);
  const leccion = useFetch(() => obtenerLeccion(id), [id]);

  if (leccion.datos && String(leccion.datos.cursoId) !== cursoId) {
    return <Navigate replace to={rutaLeccion(leccion.datos.cursoId, id)} />;
  }

  if (codigoDe(leccion.error) === 'NO_INSCRITO') {
    return (
      <main className="mx-auto w-full max-w-3xl px-4 py-10">
        <SinSalida
          titulo="No estás inscrito en este curso"
          texto="Inscríbete desde el detalle del curso para empezar sus lecciones."
          ruta={`/cursos/${cursoId}`}
          accion="Ver el curso"
        />
      </main>
    );
  }

  // Después de completar o de rendir cambian el temario y la lección.
  function recargarTodo() {
    progreso.recargar();
    leccion.recargar();
  }

  // Si ninguna de las dos peticiones tiene algo que mostrar, hay un solo aviso de carga o error.
  // La lección bloqueada o inexistente tiene su propia pantalla y no entra aquí.
  const sinNadaQueMostrar =
    !tienePantallaPropia(leccion.error) &&
    [leccion, progreso].every((pedido) => pedido.error || primeraCarga(pedido));

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10">
      {sinNadaQueMostrar ? (
        <LeccionPendiente
          cargando={primeraCarga(leccion) || primeraCarga(progreso)}
          error={leccion.error ?? progreso.error}
          alReintentar={recargarTodo}
        />
      ) : (
        <div className="grid gap-8 lg:grid-cols-3">
          <section className="min-w-0 lg:col-span-2">
            <CuerpoLeccion leccion={leccion} progreso={progreso} alCompletar={recargarTodo} />
          </section>
          <aside className="min-w-0 lg:order-first">
            <EstadoRemoto
              cargando={primeraCarga(progreso)}
              error={progreso.error}
              alReintentar={progreso.recargar}
            >
              {progreso.datos && (
                <TemarioProgreso progreso={progreso.datos} leccionActualId={Number(id)} />
              )}
            </EstadoRemoto>
          </aside>
        </div>
      )}
    </main>
  );
}

export default function VistaLeccion() {
  const { cursoId, id } = useParams();

  if (!esIdValido(cursoId) || !esIdValido(id)) return <NoEncontrada />;
  // Con `key` el estado de la pantalla (envío, mensajes) no pasa de una lección a otra.
  return <Leccion key={`${cursoId}:${id}`} cursoId={cursoId} id={id} />;
}
