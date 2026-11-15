import { lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import { Layout } from './components/Layout.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { RutaProtegida } from './routes/RutaProtegida.jsx';

const Inicio = lazy(() => import('./pages/Inicio.jsx'));
const NoEncontrada = lazy(() => import('./pages/NoEncontrada.jsx'));
const MisCursosInstructor = lazy(() => import('./pages/MisCursosInstructor.jsx'));
const EditorCurso = lazy(() => import('./pages/EditorCurso.jsx'));

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Inicio />} />
            <Route element={<RutaProtegida roles={['instructor']} />}>
              <Route path="instructor/cursos" element={<MisCursosInstructor />} />
              <Route path="instructor/cursos/nuevo" element={<EditorCurso />} />
              <Route path="instructor/cursos/:id" element={<EditorCurso />} />
              <Route path="instructor/*" element={<NoEncontrada />} />
            </Route>
            <Route path="*" element={<NoEncontrada />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
