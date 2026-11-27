import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { EstadoRemoto } from '../components/EstadoRemoto.jsx';
import { BOTON_SECUNDARIO } from '../components/estilos.js';
import { InsigniaEstado } from '../components/InsigniaEstado.jsx';
import { interpretarErrorDeApi } from '../formularios/erroresDeApi.js';
import { BOTON_PRIMARIO } from '../formularios/atributos.js';
import { useAuth } from '../hooks/useAuth.js';
import { useFetch } from '../hooks/useFetch.js';
import { useInscripcionEnCurso } from '../hooks/useInscripcionEnCurso.js';
import { accionDelDetalle, rutaDeContinuar } from '../routes/rutasEstudiante.js';
import { obtenerCurso } from '../services/catalogo.js';
import { inscribirse } from '../services/inscripciones.js';
import {
  ETIQUETAS_CATEGORIA,
  ETIQUETAS_NIVEL,
  ETIQUETAS_TIPO_LECCION,
  etiqueta,
} from '../utils/catalogos.js';
import { cantidad } from '../utils/formato.js';
import { esIdValido } from '../utils/ids.js';
import NoEncontrada from './NoEncontrada.jsx';

function codigoDe(error) {
  return error?.response?.data?.error?.code;
}

function MensajeInscripcion({ mensaje }) {
  if (!mensaje) return null;
  const esError = mensaje.tipo === 'error';
  return (
    <p
      role={esError ? 'alert' : 'status'}
      className={`mt-3 rounded-lg border px-4 py-3 text-sm break-words ${
        esError
          ? 'border-red-200 bg-red-50 text-red-800'
          : 'border-emerald-200 bg-emerald-50 text-emerald-800'
      }`}
    >
      {mensaje.texto}
    </p>
  );
}

function BotonInscribirme({ curso, usuario }) {
  const { inscrito, progreso, cargando, error, recargar, marcarInscrito } = useInscripcionEnCurso(
    curso.id,
    usuario,
  );
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState(null);
  const [archivadoAhora, setArchivadoAhora] = useState(false);

  async function inscribir() {
    setEnviando(true);
    setMensaje(null);
    try {
      await inscribirse(curso.id);
      marcarInscrito();
      setMensaje({ tipo: 'ok', texto: 'Te inscribiste en el curso.' });
    } catch (falla) {
      if (codigoDe(falla) === 'INSCRIPCION_DUPLICADA') {
        marcarInscrito();
        setMensaje({ tipo: 'ok', texto: 'Ya estabas inscrito en este curso.' });
      } else {
        setArchivadoAhora(codigoDe(falla) === 'CURSO_ARCHIVADO');
        setMensaje({ tipo: 'error', texto: interpretarErrorDeApi(falla).general });
      }
    } finally {
      setEnviando(false);
    }
  }

  const vigente = archivadoAhora ? { ...curso, estado: 'archivado' } : curso;
  const accion = accionDelDetalle({ usuario, curso: vigente, inscrito });

  return (
    <div className="mt-6">
      <EstadoRemoto cargando={cargando} error={error} alReintentar={recargar}>
        {accion === 'continuar' && (
          <Link to={rutaDeContinuar(curso, progreso)} className={BOTON_PRIMARIO}>
            Continuar
          </Link>
        )}
        {accion === 'inscribirme' && (
          <button type="button" className={BOTON_PRIMARIO} disabled={enviando} onClick={inscribir}>
            {enviando ? 'Inscribiendo…' : 'Inscribirme'}
          </button>
        )}
        {accion === 'archivado' && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            Este curso está archivado y ya no admite inscripciones.
          </p>
        )}
      </EstadoRemoto>
      <MensajeInscripcion mensaje={mensaje} />
    </div>
  );
}

function AccionInvitado({ curso }) {
  const state = { desde: { pathname: `/cursos/${curso.id}` } };
  return (
    <div className="mt-6 flex flex-wrap items-center gap-3">
      <Link to="/login" state={state} className={BOTON_PRIMARIO}>
        Ingresa para inscribirte
      </Link>
      <Link to="/registro" state={state} className={BOTON_SECUNDARIO}>
        Crear cuenta
      </Link>
    </div>
  );
}

function AccionDelCurso({ curso, usuario }) {
  if (usuario?.rol === 'estudiante') return <BotonInscribirme curso={curso} usuario={usuario} />;
  const accion = accionDelDetalle({ usuario, curso, inscrito: false });
  if (accion === 'ingresar') return <AccionInvitado curso={curso} />;
  if (accion === 'archivado') {
    return (
      <p className="mt-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        Este curso está archivado y ya no admite inscripciones.
      </p>
    );
  }
  return null;
}

function Temario({ lecciones }) {
  if (lecciones.length === 0) {
    return <p className="mt-3 text-sm text-slate-600">Este curso todavía no tiene lecciones.</p>;
  }
  return (
    <ol className="mt-3 flex flex-col gap-2">
      {lecciones.map((leccion) => (
        <li
          key={leccion.id}
          className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg border border-slate-200 px-4 py-3"
        >
          <span className="min-w-0 break-words text-slate-900">
            {leccion.orden}. {leccion.titulo}
          </span>
          <span className="text-sm text-slate-600">
            {etiqueta(ETIQUETAS_TIPO_LECCION, leccion.tipo)}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Curso({ curso, usuario }) {
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h1 className="min-w-0 text-2xl font-bold break-words text-slate-900 sm:text-3xl">
          {curso.titulo}
        </h1>
        {curso.estado === 'archivado' && <InsigniaEstado estado={curso.estado} />}
      </div>
      <p className="mt-2 text-sm text-slate-600">
        {etiqueta(ETIQUETAS_CATEGORIA, curso.categoria)} · {etiqueta(ETIQUETAS_NIVEL, curso.nivel)}{' '}
        · {cantidad(curso.totalLecciones, 'lección', 'lecciones')}
      </p>
      {curso.descripcion && (
        <p className="mt-4 whitespace-pre-line break-words text-slate-700">{curso.descripcion}</p>
      )}
      <AccionDelCurso curso={curso} usuario={usuario} />
      <h2 className="mt-8 text-lg font-semibold text-slate-900">Temario</h2>
      <Temario lecciones={curso.lecciones} />
    </>
  );
}

function CursoNoEncontrado() {
  return (
    <>
      <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Curso no encontrado</h1>
      <p className="mt-4 text-slate-600">El curso no existe o ya no está disponible.</p>
      <Link to="/cursos" className={`${BOTON_PRIMARIO} mt-6`}>
        Ver el catálogo
      </Link>
    </>
  );
}

function Detalle({ id, usuario }) {
  const { datos, error, cargando, recargar } = useFetch(() => obtenerCurso(id), [id]);

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      {error?.response?.status === 404 ? (
        <CursoNoEncontrado />
      ) : (
        <>
          {(cargando || error) && (
            <h1 className="mb-6 text-2xl font-bold text-slate-900 sm:text-3xl">
              Detalle del curso
            </h1>
          )}
          <EstadoRemoto cargando={cargando} error={error} alReintentar={recargar}>
            {datos && <Curso curso={datos} usuario={usuario} />}
          </EstadoRemoto>
        </>
      )}
    </main>
  );
}

export default function DetalleCurso() {
  const { id } = useParams();
  const { usuario } = useAuth();

  if (!esIdValido(id)) return <NoEncontrada />;
  // Con `key` el estado de la pantalla (inscrito, mensajes) no pasa de un curso o usuario a otro.
  return <Detalle key={`${id}:${usuario?.id ?? ''}`} id={id} usuario={usuario} />;
}
