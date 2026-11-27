import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router';
import { z } from 'zod';
import { CursoInaccesible } from '../components/CursoInaccesible.jsx';
import { EstadoRemoto } from '../components/EstadoRemoto.jsx';
import { PaginaEditor } from '../components/PaginaEditor.jsx';
import { aplicarErroresDeApi } from '../formularios/erroresDeApi.js';
import { useFetch } from '../hooks/useFetch.js';
import { obtenerMiCurso } from '../services/cursosInstructor.js';
import { actualizarLeccion, crearLeccion } from '../services/lecciones.js';
import { ETIQUETAS_TIPO_LECCION, TIPOS_LECCION, etiqueta } from '../utils/catalogos.js';
import { cantidad } from '../utils/formato.js';
import { esIdValido } from '../utils/ids.js';

const MENSAJE_NOTA = 'La nota mínima es un número entero de 0 a 100';

function esUrlHttp(texto) {
  try {
    const { protocol } = new URL(texto);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

// Ayuda de UI: las mismas reglas que valida la API, que es la que manda. Cada objeto
// descarta las claves que no son suyas, así un cuestionario nunca manda el contenido
// que se escribió antes de cambiar el tipo.
const titulo = z
  .string()
  .trim()
  .min(3, 'El título debe tener al menos 3 caracteres')
  .max(120, 'El título puede tener hasta 120 caracteres');

const esquemaLeccion = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.literal('contenido'),
    titulo,
    contenido: z
      .string()
      .trim()
      .min(1, 'Escribe el contenido de la lección')
      .max(20000, 'El contenido puede tener hasta 20 000 caracteres'),
    videoUrl: z
      .string()
      .trim()
      .max(2048, 'La URL puede tener hasta 2048 caracteres')
      .refine((url) => url === '' || esUrlHttp(url), { message: 'Debe ser una URL http o https' })
      .transform((url) => url || null),
  }),
  z.object({
    tipo: z.literal('cuestionario'),
    titulo,
    notaMinima: z
      .number({ error: MENSAJE_NOTA })
      .int({ error: MENSAJE_NOTA })
      .min(0, { error: MENSAJE_NOTA })
      .max(100, { error: MENSAJE_NOTA }),
  }),
]);

const NUEVA = { tipo: 'contenido', titulo: '', contenido: '', videoUrl: '', notaMinima: '' };

const CAMPOS_POR_TIPO = {
  contenido: ['titulo', 'contenido', 'videoUrl'],
  cuestionario: ['titulo', 'notaMinima'],
};

const CONTROL =
  'w-full rounded-md border border-slate-300 bg-white px-3 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-slate-900 aria-invalid:border-red-500 read-only:bg-slate-100';

function valoresDe(leccion) {
  if (!leccion) return NUEVA;
  return {
    tipo: leccion.tipo,
    titulo: leccion.titulo,
    contenido: leccion.contenido ?? '',
    videoUrl: leccion.videoUrl ?? '',
    notaMinima: leccion.notaMinima ?? '',
  };
}

function atributos(nombre, error) {
  return {
    id: `leccion-${nombre}`,
    'aria-invalid': error ? 'true' : 'false',
    'aria-describedby': error ? `leccion-${nombre}-error` : undefined,
  };
}

function Campo({ nombre, etiqueta: texto, error, ayuda, children }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={`leccion-${nombre}`} className="text-sm font-medium text-slate-700">
        {texto}
      </label>
      {children}
      {ayuda && <p className="text-sm text-slate-600">{ayuda}</p>}
      {error && (
        <p id={`leccion-${nombre}-error`} className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

function Preguntas({ leccion, cursoId }) {
  return (
    <p className="text-sm text-slate-600">
      {leccion.totalPreguntas === 0
        ? 'Este cuestionario todavía no tiene preguntas. '
        : `Tiene ${cantidad(leccion.totalPreguntas, 'pregunta', 'preguntas')}. `}
      <Link
        to={`/instructor/cursos/${cursoId}/lecciones/${leccion.id}/preguntas`}
        className="inline-flex min-h-11 items-center font-medium text-slate-900 underline focus-visible:outline-2 focus-visible:outline-slate-900"
      >
        {leccion.totalPreguntas === 0 ? 'Cargar preguntas' : 'Editar preguntas'}
      </Link>
    </p>
  );
}

// Sin `leccion` crea una nueva y deja elegir el tipo; con `leccion` el tipo se muestra
// pero no se cambia (para cambiarlo, se borra y se crea otra).
function FormularioLeccion({ leccion, textoEnviar, alEnviar }) {
  const [errorGeneral, setErrorGeneral] = useState(null);
  const {
    register,
    handleSubmit,
    setError,
    getValues,
    control,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(esquemaLeccion), defaultValues: valoresDe(leccion) });
  const tipo = useWatch({ control, name: 'tipo' });
  const notaBloqueada = Boolean(leccion?.rendida);

  async function enviar(datos) {
    setErrorGeneral(null);
    try {
      await alEnviar(datos);
    } catch (error) {
      const campos = CAMPOS_POR_TIPO[getValues('tipo')];
      setErrorGeneral(aplicarErroresDeApi(error, setError, { campos }));
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit(enviar)} className="flex flex-col gap-4">
      {errorGeneral && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm break-words text-red-800"
        >
          {errorGeneral}
        </p>
      )}

      {leccion ? (
        <p className="text-sm text-slate-700">
          <span className="font-medium">Tipo:</span> {etiqueta(ETIQUETAS_TIPO_LECCION, tipo)}{' '}
          <span className="text-slate-500">(no se puede cambiar)</span>
        </p>
      ) : (
        <Campo nombre="tipo" etiqueta="Tipo">
          <select {...atributos('tipo')} {...register('tipo')} className={`${CONTROL} min-h-11`}>
            {TIPOS_LECCION.map((valor) => (
              <option key={valor} value={valor}>
                {ETIQUETAS_TIPO_LECCION[valor]}
              </option>
            ))}
          </select>
        </Campo>
      )}

      <Campo nombre="titulo" etiqueta="Título" error={errors.titulo?.message}>
        <input
          type="text"
          {...atributos('titulo', errors.titulo)}
          {...register('titulo')}
          className={`${CONTROL} min-h-11`}
        />
      </Campo>

      {tipo === 'cuestionario' ? (
        <Campo
          nombre="notaMinima"
          etiqueta="Nota mínima para aprobar (0 a 100)"
          error={errors.notaMinima?.message}
          ayuda={
            notaBloqueada
              ? 'Hay estudiantes que ya rindieron este cuestionario; la nota mínima no se puede cambiar.'
              : undefined
          }
        >
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={100}
            step={1}
            readOnly={notaBloqueada}
            {...atributos('notaMinima', errors.notaMinima)}
            {...register('notaMinima', { valueAsNumber: true })}
            className={`${CONTROL} min-h-11 sm:max-w-40`}
          />
        </Campo>
      ) : (
        <>
          <Campo nombre="contenido" etiqueta="Contenido" error={errors.contenido?.message}>
            <textarea
              rows={10}
              {...atributos('contenido', errors.contenido)}
              {...register('contenido')}
              className={`${CONTROL} py-2`}
            />
          </Campo>
          <Campo
            nombre="videoUrl"
            etiqueta="Video (URL, opcional)"
            error={errors.videoUrl?.message}
          >
            <input
              type="url"
              inputMode="url"
              placeholder="https://"
              {...atributos('videoUrl', errors.videoUrl)}
              {...register('videoUrl')}
              className={`${CONTROL} min-h-11`}
            />
          </Campo>
        </>
      )}

      <div>
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex min-h-11 items-center rounded-md bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {textoEnviar}
        </button>
      </div>
    </form>
  );
}

function PaginaDelCurso({ cursoId, titulo, children }) {
  return (
    <PaginaEditor
      titulo={titulo}
      volverA={`/instructor/cursos/${cursoId}`}
      textoVolver="← Volver al curso"
    >
      {children}
    </PaginaEditor>
  );
}

function LeccionNoEncontrada({ cursoId }) {
  return (
    <PaginaDelCurso cursoId={cursoId} titulo="Lección no encontrada">
      <p className="text-slate-600">
        La lección no existe o no es de este curso.{' '}
        <Link
          to={`/instructor/cursos/${cursoId}`}
          className="inline-flex min-h-11 items-center font-medium text-slate-900 underline focus-visible:outline-2 focus-visible:outline-slate-900"
        >
          Ir al curso
        </Link>
      </p>
    </PaginaDelCurso>
  );
}

function NuevaLeccion({ cursoId }) {
  const navigate = useNavigate();

  async function crear(datos) {
    await crearLeccion(cursoId, datos);
    navigate(`/instructor/cursos/${cursoId}`, { replace: true });
  }

  return (
    <PaginaDelCurso cursoId={cursoId} titulo="Nueva lección">
      <p className="text-sm text-slate-600">La lección se agrega al final del curso.</p>
      <FormularioLeccion textoEnviar="Crear lección" alEnviar={crear} />
    </PaginaDelCurso>
  );
}

// Los datos de la lección salen del detalle del curso del instructor.
function EditarLeccion({ cursoId, id }) {
  const navigate = useNavigate();
  const { datos, error, cargando, recargar } = useFetch(() => obtenerMiCurso(cursoId), [cursoId]);
  const leccion = datos?.lecciones?.find((candidata) => candidata.id === id);
  const estado = error?.response?.status;

  if (estado === 403 || estado === 404) {
    return <CursoInaccesible estado={estado} accion="editar sus lecciones" />;
  }
  if (!cargando && !error && datos && !leccion) return <LeccionNoEncontrada cursoId={cursoId} />;

  async function guardar(cambios) {
    await actualizarLeccion(leccion.id, cambios);
    navigate(`/instructor/cursos/${cursoId}`);
  }

  return (
    <PaginaDelCurso cursoId={cursoId} titulo="Editar lección">
      <EstadoRemoto cargando={cargando} error={error} alReintentar={recargar}>
        {leccion && (
          <>
            <p className="text-sm break-words text-slate-600">
              Curso: <span className="font-medium text-slate-800">{datos.titulo}</span> · lección{' '}
              {leccion.orden}
            </p>
            {leccion.tipo === 'cuestionario' && <Preguntas leccion={leccion} cursoId={cursoId} />}
            <FormularioLeccion leccion={leccion} textoEnviar="Guardar lección" alEnviar={guardar} />
          </>
        )}
      </EstadoRemoto>
    </PaginaDelCurso>
  );
}

export default function EditorLeccion() {
  const { cursoId, id } = useParams();

  if (!esIdValido(cursoId)) {
    return (
      <PaginaEditor
        titulo="Curso no encontrado"
        volverA="/instructor/cursos"
        textoVolver="← Volver a mis cursos"
      >
        <p className="text-slate-600">La dirección no corresponde a ningún curso.</p>
      </PaginaEditor>
    );
  }
  if (id === undefined) return <NuevaLeccion cursoId={cursoId} />;
  if (!esIdValido(id)) return <LeccionNoEncontrada cursoId={cursoId} />;
  return <EditarLeccion key={`${cursoId}/${id}`} cursoId={cursoId} id={Number(id)} />;
}
