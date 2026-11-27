import { Suspense, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router';
import { tituloDeRuta } from '../routes/titulos.js';
import { Navbar } from './Navbar.jsx';

export function Layout() {
  const { pathname } = useLocation();

  useEffect(() => {
    document.title = tituloDeRuta(pathname);
  }, [pathname]);

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <Navbar />
      <Suspense fallback={null}>
        <Outlet />
      </Suspense>
    </div>
  );
}
