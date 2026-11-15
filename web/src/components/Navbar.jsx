import { Link, NavLink, useNavigate } from 'react-router';
import { useAuth } from '../hooks/useAuth.js';

const BASE_ENLACE =
  'inline-flex min-h-11 items-center rounded-md px-2 text-sm whitespace-nowrap focus-visible:outline-2 focus-visible:outline-slate-900 sm:px-3';

function claseEnlace({ isActive }) {
  return isActive
    ? `${BASE_ENLACE} font-semibold text-slate-900`
    : `${BASE_ENLACE} text-slate-600 hover:text-slate-900`;
}

function EnlacesSinSesion() {
  return (
    <>
      <NavLink to="/login" className={claseEnlace}>
        Ingresar
      </NavLink>
      <NavLink to="/registro" className={claseEnlace}>
        Crear cuenta
      </NavLink>
    </>
  );
}

function EnlacesConSesion({ usuario, alCerrarSesion }) {
  return (
    <>
      <span className="hidden max-w-48 truncate px-2 text-sm text-slate-600 md:inline">
        {usuario.nombre}
      </span>
      {usuario.rol === 'instructor' && (
        <NavLink to="/instructor/cursos" className={claseEnlace}>
          Mis cursos
        </NavLink>
      )}
      <NavLink to="/perfil" className={claseEnlace}>
        Perfil
      </NavLink>
      <button
        type="button"
        onClick={alCerrarSesion}
        className={`${BASE_ENLACE} text-slate-600 hover:text-slate-900`}
      >
        Cerrar sesión
      </button>
    </>
  );
}

export function Navbar() {
  const { usuario, cerrarSesion } = useAuth();
  const navigate = useNavigate();

  function salir() {
    cerrarSesion();
    navigate('/');
  }

  return (
    <header className="border-b border-slate-200 bg-white">
      <nav
        aria-label="Principal"
        className="mx-auto flex w-full max-w-3xl items-center justify-between gap-2 px-4"
      >
        <Link
          to="/"
          className="inline-flex min-h-14 items-center text-lg font-bold text-slate-900 focus-visible:outline-2 focus-visible:outline-slate-900"
        >
          MiniAula
        </Link>
        <div className="flex flex-wrap items-center justify-end gap-x-1">
          <NavLink to="/" end className={claseEnlace}>
            Inicio
          </NavLink>
          {usuario ? (
            <EnlacesConSesion usuario={usuario} alCerrarSesion={salir} />
          ) : (
            <EnlacesSinSesion />
          )}
        </div>
      </nav>
    </header>
  );
}
