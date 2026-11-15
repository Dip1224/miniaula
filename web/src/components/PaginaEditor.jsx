import { Link } from 'react-router';

export function PaginaEditor({ titulo, volverA, textoVolver, children }) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6 sm:py-10">
      <Link
        to={volverA}
        className="inline-flex min-h-11 items-center text-sm text-slate-600 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-slate-900"
      >
        {textoVolver}
      </Link>
      <h1 className="mt-2 text-2xl font-bold break-words text-slate-900 sm:text-3xl">{titulo}</h1>
      <div className="mt-6 flex flex-col gap-6">{children}</div>
    </main>
  );
}
