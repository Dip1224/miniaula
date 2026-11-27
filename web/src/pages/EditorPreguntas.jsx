import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { BOTON_NEUTRO, BOTON_PELIGRO } from '../components/botonesPregunta.js';
import { AvisoFormulario } from '../components/CampoFormulario.jsx';
import { EstadoRemoto } from '../components/EstadoRemoto.jsx';
import { BOTON_SECUNDARIO } from '../components/estilos.js';
import { FormularioNotaMinima } from '../components/FormularioNotaMinima.jsx';
import { FormularioPregunta } from '../components/FormularioPregunta.jsx';
import { InsigniaEstado } from '../components/InsigniaEstado.jsx';
import { PaginaEditor } from '../components/PaginaEditor.jsx';
import { interpretarErrorDeApi } from '../formularios/erroresDeApi.js';
import { useFetch } from '../hooks/useFetch.js';
import { obtenerMiCurso } from '../services/cursosInstructor.js';
import { actualizarLeccion, obtenerMiLeccion } from '../services/lecciones.js';
import { actualizarPregunta, crearPregunta, eliminarPregunta } from '../services/preguntas.js';
import { cantidad } from '../utils/formato.js';
import { esIdValido } from '../utils/ids.js';

const ID_MOTIVO = 'motivo-cuestionario-rendido';

function mensajeDeError(error) {
  return interpretarErrorDeApi(error).general ?? 'Ocurrió un error inesperado';
}

function Pagina({ titulo, cursoId, children }) {
  const alCurso = cursoId !== undefined;
  return (
    <PaginaEditor
      titulo={titulo}
      volverA={alCurso ? `/instructor/cursos/${cursoId}` : '/instructor/cursos'}
      textoVolver={alCurso ? '← Volver al curso' : '← Volver a mis cursos'}
    >
      {children}
    </PaginaEditor>
  );
}

function Mensaje({ titulo, cursoId, children }) {
  return (
    <Pagina titulo={titulo} cursoId={cursoId}>
      <p className="text-slate-600">{children}</p>
    </Pagina>
  );
}

function PreguntaGuardada({ pregunta, numero, bloqueada, ocupado, confirmando, error, acciones }) {
  const describe = bloqueada ? ID_MOTIVO : undefined;
  const { alEditar, alPedirBorrar, alConfirmar, alCancelar } = acciones;
  return (
    <li className="rounded-lg border border-slate-200 p-3 sm:p-4">
      <p className="text-base font-semibold break-words text-slate-900">
        <span className="text-slate-500 tabular-nums">{numero}.</span> {pregunta.enunciado}
      </p>
      <ul className="mt-2 flex list-disc flex-col gap-1 pl-6 text-sm break-words text-slate-700">
        {pregunta.opciones.map((opcion, indice) => (
          <li key={indice}>{opcion}</li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className={BOTON_NEUTRO}
          aria-label={`Editar la pregunta ${numero}`}
          aria-describedby={describe}
          disabled={ocupado || bloqueada}
          onClick={alEditar}
        >
          Editar
        </button>
        <button
          type="button"
          className={BOTON_PELIGRO}
          aria-label={`Borrar la pregunta ${numero}`}
          aria-describedby={describe}
          disabled={ocupado || bloqueada}
          onClick={alPedirBorrar}
        >
          Borrar
        </button>
      </div>
      {confirmando && !bloqueada && (
        <div
          role="group"
          aria-label="Confirmar el borrado de la pregunta"
          className="mt-3 rounded-md border border-red-200 bg-red-50 p-3"
        >
          <p className="text-sm text-red-800">¿Borrar esta pregunta? No se puede deshacer.</p>
          {error && (
            <p role="alert" className="mt-2 text-sm break-words font-medium text-red-800">
              {error}
            </p>
          )}
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              className={BOTON_PELIGRO}
              disabled={ocupado}
              onClick={alConfirmar}
            >
              Sí, borrar pregunta
            </button>
            <button type="button" className={BOTON_NEUTRO} disabled={ocupado} onClick={alCancelar}>
              Cancelar
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

// Las preguntas y la nota viven aquí después de cargar: cada cambio de la API se refleja en la
// lista sin volver a pedir la lección.
function Cuestionario({ curso, leccion }) {
  const [preguntas, setPreguntas] = useState(leccion.preguntas);
  const [editando, setEditando] = useState(null);
  const [confirmando, setConfirmando] = useState(null);
  const [errorBorrado, setErrorBorrado] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState(null);
  const bloqueada = leccion.rendida;

  function abrir(estado) {
    setEditando(estado);
    setConfirmando(null);
    setErrorBorrado(null);
    setAviso(null);
  }

  async function crear(datos) {
    const nueva = await crearPregunta(leccion.id, datos);
    setPreguntas((actuales) => [...actuales, nueva]);
    setEditando(null);
    setAviso('Pregunta creada.');
  }

  async function guardar(id, datos) {
    const editada = await actualizarPregunta(id, datos);
    setPreguntas((actuales) => actuales.map((p) => (p.id === editada.id ? editada : p)));
    setEditando(null);
    setAviso('Pregunta guardada.');
  }

  async function borrar(id) {
    setOcupado(true);
    setErrorBorrado(null);
    try {
      await eliminarPregunta(id);
      setPreguntas((actuales) => actuales.filter((p) => p.id !== id));
      setConfirmando(null);
      setAviso('Pregunta borrada.');
    } catch (error) {
      setErrorBorrado(mensajeDeError(error));
    } finally {
      setOcupado(false);
    }
  }

  async function guardarNota(notaMinima) {
    await actualizarLeccion(leccion.id, {
      tipo: 'cuestionario',
      titulo: leccion.titulo,
      notaMinima,
    });
  }

  return (
    <>
      <p className="text-sm break-words text-slate-600">
        Curso: <span className="font-medium text-slate-800">{curso.titulo}</span>{' '}
        <InsigniaEstado estado={curso.estado} /> · lección {leccion.orden}:{' '}
        <span className="font-medium text-slate-800">{leccion.titulo}</span>
      </p>

      {bloqueada && (
        <p
          id={ID_MOTIVO}
          className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
        >
          Hay estudiantes que ya rindieron este cuestionario: no se pueden agregar, editar ni borrar
          preguntas, ni cambiar la nota mínima.
        </p>
      )}

      <section aria-labelledby="titulo-nota" className="flex flex-col gap-2">
        <h2 id="titulo-nota" className="text-lg font-semibold text-slate-900">
          Nota mínima
        </h2>
        <FormularioNotaMinima
          notaMinima={leccion.notaMinima}
          bloqueada={bloqueada}
          alGuardar={guardarNota}
        />
      </section>

      <section aria-labelledby="titulo-preguntas" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="titulo-preguntas" className="text-lg font-semibold text-slate-900">
            Preguntas ({preguntas.length})
          </h2>
          {editando !== 'nueva' && (
            <button
              type="button"
              className={BOTON_NEUTRO}
              aria-describedby={bloqueada ? ID_MOTIVO : undefined}
              disabled={bloqueada}
              onClick={() => abrir('nueva')}
            >
              Agregar pregunta
            </button>
          )}
        </div>

        {aviso && <AvisoFormulario tipo="ok">{aviso}</AvisoFormulario>}

        {preguntas.length === 0 && editando !== 'nueva' && (
          <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-slate-700">
            Este cuestionario todavía no tiene preguntas.
            {curso.estado !== 'borrador' &&
              ' Mientras no tenga, los estudiantes no podrán rendirlo.'}
          </p>
        )}

        {(preguntas.length > 0 || editando === 'nueva') && (
          <ol
            className="flex flex-col gap-3"
            aria-label={cantidad(preguntas.length, 'pregunta', 'preguntas')}
          >
            {preguntas.map((pregunta, indice) =>
              editando === pregunta.id ? (
                <li key={pregunta.id}>
                  <FormularioPregunta
                    pregunta={pregunta}
                    alEnviar={(datos) => guardar(pregunta.id, datos)}
                    alCancelar={() => abrir(null)}
                  />
                </li>
              ) : (
                <PreguntaGuardada
                  key={pregunta.id}
                  pregunta={pregunta}
                  numero={indice + 1}
                  bloqueada={bloqueada}
                  ocupado={ocupado}
                  confirmando={confirmando === pregunta.id}
                  error={errorBorrado}
                  acciones={{
                    alEditar: () => abrir(pregunta.id),
                    alPedirBorrar: () => {
                      abrir(null);
                      setConfirmando(pregunta.id);
                    },
                    alConfirmar: () => borrar(pregunta.id),
                    alCancelar: () => {
                      setConfirmando(null);
                      setErrorBorrado(null);
                    },
                  }}
                />
              ),
            )}
            {editando === 'nueva' && (
              <li>
                <FormularioPregunta alEnviar={crear} alCancelar={() => abrir(null)} />
              </li>
            )}
          </ol>
        )}
      </section>
    </>
  );
}

async function cargarTodo(cursoId, id) {
  const [curso, leccion] = await Promise.all([obtenerMiCurso(cursoId), obtenerMiLeccion(id)]);
  return { curso, leccion };
}

function Preguntas({ cursoId, id }) {
  const { datos, error, cargando, recargar } = useFetch(
    () => cargarTodo(cursoId, id),
    [cursoId, id],
  );
  const estado = error?.response?.status;

  if (estado === 403) {
    return (
      <Mensaje titulo="Sin permiso">
        Esta lección es de otro instructor: no puedes ver ni cambiar sus preguntas.
      </Mensaje>
    );
  }
  if (estado === 404) {
    return (
      <Pagina titulo="Lección no encontrada">
        <p className="text-slate-600">
          La lección o el curso no existen o ya no están disponibles.
        </p>
        <div>
          <Link to="/instructor/cursos" className={BOTON_SECUNDARIO}>
            Ir a mis cursos
          </Link>
        </div>
      </Pagina>
    );
  }

  const leccion = datos?.curso.lecciones.find((candidata) => candidata.id === id);
  if (!cargando && !error && datos && !leccion) {
    return (
      <Mensaje titulo="Lección no encontrada" cursoId={cursoId}>
        La lección no existe o no es de este curso.
      </Mensaje>
    );
  }
  if (datos && leccion?.tipo !== 'cuestionario' && !cargando && !error) {
    return (
      <Mensaje titulo="Esta lección no es un cuestionario" cursoId={cursoId}>
        Solo los cuestionarios tienen preguntas.
      </Mensaje>
    );
  }

  return (
    <Pagina titulo="Preguntas del cuestionario" cursoId={cursoId}>
      <EstadoRemoto cargando={cargando} error={error} alReintentar={recargar}>
        {datos && <Cuestionario curso={datos.curso} leccion={datos.leccion} />}
      </EstadoRemoto>
    </Pagina>
  );
}

export default function EditorPreguntas() {
  const { cursoId, id } = useParams();

  if (!esIdValido(cursoId)) {
    return (
      <Mensaje titulo="Curso no encontrado">La dirección no corresponde a ningún curso.</Mensaje>
    );
  }
  if (!esIdValido(id)) {
    return (
      <Mensaje titulo="Lección no encontrada" cursoId={cursoId}>
        La dirección no corresponde a ninguna lección.
      </Mensaje>
    );
  }
  return <Preguntas key={`${cursoId}/${id}`} cursoId={cursoId} id={Number(id)} />;
}
