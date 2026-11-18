export const CONTROL =
  'w-full rounded-md border border-slate-300 bg-white px-3 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-slate-900 aria-invalid:border-red-500';

export const BOTON_PRIMARIO =
  'inline-flex min-h-11 items-center rounded-md bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:cursor-not-allowed disabled:opacity-50';

export const ENLACE =
  'font-medium text-slate-900 underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900';

// Une el campo con su mensaje de error: `aria-invalid` y `aria-describedby` apuntan a `${id}-error`.
export function atributosCampo(id, error) {
  return {
    id,
    'aria-invalid': error ? 'true' : 'false',
    'aria-describedby': error ? `${id}-error` : undefined,
  };
}
