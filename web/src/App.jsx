import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';

const Inicio = lazy(() => import('./pages/Inicio.jsx'));

export function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={<Inicio />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
