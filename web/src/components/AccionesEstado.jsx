import { useState } from 'react';
import { cantidad } from '../utils/formato.js';
import { InsigniaEstado } from './InsigniaEstado.jsx';

const BOTON =
  'inline-flex min-h-11 items-center justify-center rounded-md border px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50';
const BOTON_NEUTRO = `${BOTON} border-slate-300 bg-white text-slate-800 hover:bg-slate-50 focus-visible:outline-slate-900`;
const BOTON_PELIGRO = `${BOTON} border-red-300 bg-white text-red-700 hover:bg-red-50 focus-visible:outline-red-700`;

// Publicar desde borrador o archivado; archivar solo un publicado. Nunca vuelve a borrador.
function siguienteEstado(estado) {
  return estado === 'publicado'
    ? { estado: 'archivado', texto: 'Archivar' }
    : { estado: 'publicado', texto: 'Publicar' };
}

export function AccionesEstado({ curso, ocupado, alCambiarEstado, alEliminar }) {
  const [confirmando, setConfirmando] = useState(false);
  const siguiente = siguienteEstado(curso.estado);
  const conInscritos = curso.totalInscritos > 0;

  async function confirmar() {
    await alEliminar();
    setConfirmando(false);
  }

  return (
    <section aria-label="Estado del curso" className="rounded-lg border border-slate-200 p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
        <InsigniaEstado estado={curso.estado} />
        <span>
          {cantidad(curso.totalLecciones, 'lección', 'lecciones')} ·{' '}
          {cantidad(curso.totalInscritos, 'inscrito', 'inscritos')}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className={BOTON_NEUTRO}
          disabled={ocupado}
          onClick={() => alCambiarEstado(siguiente.estado)}
        >
          {siguiente.texto}
        </button>
        <button
          type="button"
          className={BOTON_PELIGRO}
          disabled={ocupado || conInscritos}
          aria-describedby={conInscritos ? 'motivo-no-eliminar' : undefined}
          onClick={() => setConfirmando(true)}
        >
          Eliminar curso
        </button>
      </div>

      {conInscritos && (
        <p id="motivo-no-eliminar" className="mt-2 text-sm text-slate-600">
          No se puede eliminar porque tiene estudiantes inscritos; puedes archivarlo.
        </p>
      )}

      {confirmando && !conInscritos && (
        <div
          role="group"
          aria-label="Confirmar eliminación"
          className="mt-3 rounded-md border border-red-200 bg-red-50 p-3"
        >
          <p className="text-sm break-words text-red-800">
            ¿Eliminar «{curso.titulo}»? También se borran sus lecciones. No se puede deshacer.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={BOTON_PELIGRO} disabled={ocupado} onClick={confirmar}>
              Sí, eliminar
            </button>
            <button
              type="button"
              className={BOTON_NEUTRO}
              disabled={ocupado}
              onClick={() => setConfirmando(false)}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
