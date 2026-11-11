import { lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import { Layout } from './components/Layout.jsx';
import { AuthProvider } from './context/AuthContext.jsx';

const Inicio = lazy(() => import('./pages/Inicio.jsx'));
const NoEncontrada = lazy(() => import('./pages/NoEncontrada.jsx'));

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Inicio />} />
            <Route path="*" element={<NoEncontrada />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
