import { Suspense } from 'react';
import { Outlet } from 'react-router';
import { Navbar } from './Navbar.jsx';

export function Layout() {
  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <Navbar />
      <Suspense fallback={null}>
        <Outlet />
      </Suspense>
    </div>
  );
}
