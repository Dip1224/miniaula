import { ETIQUETAS_ESTADO_CURSO, etiqueta } from '../utils/catalogos.js';

const COLOR_ESTADO = {
  borrador: 'border-slate-300 bg-slate-100 text-slate-700',
  publicado: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  archivado: 'border-amber-200 bg-amber-50 text-amber-800',
};

export function InsigniaEstado({ estado }) {
  return (
    <span
      className={`rounded-full border px-2 py-0.5 text-xs font-medium ${COLOR_ESTADO[estado] ?? COLOR_ESTADO.borrador}`}
    >
      {etiqueta(ETIQUETAS_ESTADO_CURSO, estado)}
    </span>
  );
}
