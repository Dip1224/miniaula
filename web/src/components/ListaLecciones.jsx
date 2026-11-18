import { useState } from 'react';
import { Link } from 'react-router';
import { ETIQUETAS_TIPO_LECCION, etiqueta } from '../utils/catalogos.js';
import { cantidad } from '../utils/formato.js';

const BOTON =
  'inline-flex min-h-11 items-center justify-center rounded-md border px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50';
const BOTON_NEUTRO = `${BOTON} border-slate-300 bg-white text-slate-800 hover:bg-slate-50 focus-visible:outline-slate-900`;
const BOTON_PELIGRO = `${BOTON} border-red-300 bg-white text-red-700 hover:bg-red-50 focus-visible:outline-red-700`;
const ID_MOTIVO = 'motivo-lecciones-bloqueadas';

function Detalle({ leccion, cursoId }) {
  if (leccion.tipo !== 'cuestionario') {
    return (
      <p className="text-sm text-slate-600">
        {etiqueta(ETIQUETAS_TIPO_LECCION, leccion.tipo)}
        {leccion.videoUrl ? ' · con video' : ''}
      </p>
    );
  }
  return (
    <>
      <p className="text-sm text-slate-600">
        {etiqueta(ETIQUETAS_TIPO_LECCION, leccion.tipo)} · nota mínima {leccion.notaMinima} ·{' '}
        <Link
          to={`/instructor/cursos/${cursoId}/lecciones/${leccion.id}/preguntas`}
          className="inline-flex min-h-11 items-center underline hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-slate-900"
        >
          {cantidad(leccion.totalPreguntas, 'pregunta', 'preguntas')}
        </Link>
      </p>
      {leccion.totalPreguntas === 0 && (
        <p className="text-sm text-amber-800">Este cuestionario todavía no tiene preguntas.</p>
      )}
    </>
  );
}

function FilaLeccion({
  leccion,
  cursoId,
  esPrimera,
  esUltima,
  bloqueada,
  ocupado,
  confirmando,
  alMover,
  alPedirEliminar,
  alConfirmar,
  alCancelar,
}) {
  const describe = bloqueada ? ID_MOTIVO : undefined;

  return (
    <li className="rounded-lg border border-slate-200 p-3 sm:p-4">
      <div className="flex items-start gap-3">
        <span className="pt-0.5 text-sm font-semibold text-slate-500 tabular-nums">
          {leccion.orden}.
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-semibold break-words text-slate-900">{leccion.titulo}</h3>
          <Detalle leccion={leccion} cursoId={cursoId} />
        </div>
      </div>

      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          className={BOTON_NEUTRO}
          aria-label={`Subir «${leccion.titulo}»`}
          aria-describedby={describe}
          disabled={ocupado || bloqueada || esPrimera}
          onClick={() => alMover('arriba')}
        >
          Subir
        </button>
        <button
          type="button"
          className={BOTON_NEUTRO}
          aria-label={`Bajar «${leccion.titulo}»`}
          aria-describedby={describe}
          disabled={ocupado || bloqueada || esUltima}
          onClick={() => alMover('abajo')}
        >
          Bajar
        </button>
        <Link
          to={`/instructor/cursos/${cursoId}/lecciones/${leccion.id}`}
          aria-label={`Editar «${leccion.titulo}»`}
          className={BOTON_NEUTRO}
        >
          Editar
        </Link>
        <button
          type="button"
          className={BOTON_PELIGRO}
          aria-label={`Eliminar «${leccion.titulo}»`}
          aria-describedby={describe}
          disabled={ocupado || bloqueada}
          onClick={alPedirEliminar}
        >
          Eliminar
        </button>
      </div>

      {confirmando && !bloqueada && (
        <div
          role="group"
          aria-label="Confirmar eliminación de la lección"
          className="mt-3 rounded-md border border-red-200 bg-red-50 p-3"
        >
          <p className="text-sm break-words text-red-800">
            ¿Eliminar «{leccion.titulo}»? Las lecciones siguientes suben un lugar. No se puede
            deshacer.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              className={BOTON_PELIGRO}
              disabled={ocupado}
              onClick={alConfirmar}
            >
              Sí, eliminar lección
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

// Lista de lecciones del editor de curso. Con inscritos, reordenar y eliminar quedan
// deshabilitados con el motivo a la vista (ayuda de UI: el servidor manda). `children`
// se muestra debajo del encabezado (el aviso del resultado de la última acción).
export function ListaLecciones({
  cursoId,
  lecciones,
  conInscritos,
  ocupado,
  alMover,
  alEliminar,
  children,
}) {
  const [confirmandoId, setConfirmandoId] = useState(null);

  async function confirmar(leccion) {
    await alEliminar(leccion);
    setConfirmandoId(null);
  }

  return (
    <section aria-label="Lecciones del curso" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold text-slate-900">Lecciones</h2>
        <Link
          to={`/instructor/cursos/${cursoId}/lecciones/nueva`}
          className="inline-flex min-h-11 items-center rounded-md bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
        >
          Agregar lección
        </Link>
      </div>

      {conInscritos && lecciones.length > 0 && (
        <p id={ID_MOTIVO} className="text-sm text-slate-600">
          Con estudiantes inscritos no se pueden reordenar ni eliminar lecciones; sí puedes
          editarlas y agregar nuevas al final.
        </p>
      )}

      {children}

      {lecciones.length === 0 ? (
        <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
          Este curso todavía no tiene lecciones. Agrega la primera para poder publicarlo.
        </p>
      ) : (
        <ol className="flex flex-col gap-3">
          {lecciones.map((leccion, indice) => (
            <FilaLeccion
              key={leccion.id}
              leccion={leccion}
              cursoId={cursoId}
              esPrimera={indice === 0}
              esUltima={indice === lecciones.length - 1}
              bloqueada={conInscritos}
              ocupado={ocupado}
              confirmando={confirmandoId === leccion.id}
              alMover={(direccion) => alMover(indice, direccion)}
              alPedirEliminar={() => setConfirmandoId(leccion.id)}
              alConfirmar={() => confirmar(leccion)}
              alCancelar={() => setConfirmandoId(null)}
            />
          ))}
        </ol>
      )}
    </section>
  );
}
