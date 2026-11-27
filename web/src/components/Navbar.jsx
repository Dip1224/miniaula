import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../hooks/useAuth.js';
import { enlacesDeNavbar, esRutaDeLeccion } from '../routes/acceso.js';

const BASE_ENLACE =
  'inline-flex min-h-11 items-center rounded-md px-2 text-sm whitespace-nowrap focus-visible:outline-2 focus-visible:outline-slate-900 sm:px-3';

function claseEnlace({ isActive }) {
  return isActive
    ? `${BASE_ENLACE} font-semibold text-slate-900`
    : `${BASE_ENLACE} text-slate-600 hover:text-slate-900`;
}

export function Navbar() {
  const { usuario, cerrarSesion } = useAuth();
  const navigate = useNavigate();
  const enLeccion = esRutaDeLeccion(useLocation().pathname);

  function salir() {
    cerrarSesion();
    navigate('/');
  }

  return (
    <header className="border-b border-slate-200 bg-white">
      <nav
        aria-label="Principal"
        className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-x-2 px-4"
      >
        <Link
          to="/"
          className="inline-flex min-h-14 items-center text-lg font-bold text-slate-900 focus-visible:outline-2 focus-visible:outline-slate-900"
        >
          MiniAula
        </Link>
        <div className="-mx-2 flex w-full flex-wrap items-center gap-x-1 pb-1 sm:mx-0 sm:w-auto sm:justify-end sm:pb-0">
          {usuario && (
            <span className="hidden max-w-48 truncate px-2 text-sm text-slate-600 md:inline">
              {usuario.nombre}
            </span>
          )}
          {enlacesDeNavbar(usuario).map(({ to, texto }) => (
            <NavLink key={to} to={to} end={enLeccion} className={claseEnlace}>
              {texto}
            </NavLink>
          ))}
          {usuario && (
            <button
              type="button"
              onClick={salir}
              className={`${BASE_ENLACE} text-slate-600 hover:text-slate-900`}
            >
              Cerrar sesión
            </button>
          )}
        </div>
      </nav>
    </header>
  );
}
