import { Link, NavLink } from 'react-router';

function claseEnlace({ isActive }) {
  const base =
    'inline-flex min-h-11 items-center rounded-md px-3 text-sm focus-visible:outline-2 focus-visible:outline-slate-900';
  return isActive
    ? `${base} font-semibold text-slate-900`
    : `${base} text-slate-600 hover:text-slate-900`;
}

export function Navbar() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <nav
        aria-label="Principal"
        className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-4"
      >
        <Link
          to="/"
          className="inline-flex min-h-14 items-center text-lg font-bold text-slate-900 focus-visible:outline-2 focus-visible:outline-slate-900"
        >
          MiniAula
        </Link>
        <NavLink to="/" end className={claseEnlace}>
          Inicio
        </NavLink>
      </nav>
    </header>
  );
}
