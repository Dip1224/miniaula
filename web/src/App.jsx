import { lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import { Layout } from './components/Layout.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { RutaProtegida } from './routes/RutaProtegida.jsx';

const Inicio = lazy(() => import('./pages/Inicio.jsx'));
const NoEncontrada = lazy(() => import('./pages/NoEncontrada.jsx'));
const Login = lazy(() => import('./pages/Login.jsx'));
const Registro = lazy(() => import('./pages/Registro.jsx'));
const Perfil = lazy(() => import('./pages/Perfil.jsx'));
const Catalogo = lazy(() => import('./pages/Catalogo.jsx'));
const DetalleCurso = lazy(() => import('./pages/DetalleCurso.jsx'));
const MisCursos = lazy(() => import('./pages/MisCursos.jsx'));
const VistaLeccion = lazy(() => import('./pages/VistaLeccion.jsx'));
const MisCursosInstructor = lazy(() => import('./pages/MisCursosInstructor.jsx'));
const EditorCurso = lazy(() => import('./pages/EditorCurso.jsx'));
const EditorLeccion = lazy(() => import('./pages/EditorLeccion.jsx'));
const EditorPreguntas = lazy(() => import('./pages/EditorPreguntas.jsx'));
const PanelCurso = lazy(() => import('./pages/PanelCurso.jsx'));

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Inicio />} />
            <Route path="login" element={<Login />} />
            <Route path="registro" element={<Registro />} />
            <Route path="cursos" element={<Catalogo />} />
            <Route path="cursos/:id" element={<DetalleCurso />} />
            <Route element={<RutaProtegida />}>
              <Route path="perfil" element={<Perfil />} />
            </Route>
            <Route element={<RutaProtegida roles={['estudiante']} />}>
              <Route path="mis-cursos" element={<MisCursos />} />
              <Route path="cursos/:cursoId/lecciones/:id" element={<VistaLeccion />} />
            </Route>
            <Route element={<RutaProtegida roles={['instructor']} />}>
              <Route path="instructor/cursos" element={<MisCursosInstructor />} />
              <Route path="instructor/cursos/nuevo" element={<EditorCurso />} />
              <Route path="instructor/cursos/:id" element={<EditorCurso />} />
              <Route path="instructor/cursos/:id/panel" element={<PanelCurso />} />
              <Route
                path="instructor/cursos/:cursoId/lecciones/nueva"
                element={<EditorLeccion />}
              />
              <Route path="instructor/cursos/:cursoId/lecciones/:id" element={<EditorLeccion />} />
              <Route
                path="instructor/cursos/:cursoId/lecciones/:id/preguntas"
                element={<EditorPreguntas />}
              />
              <Route path="instructor/*" element={<NoEncontrada />} />
            </Route>
            <Route path="*" element={<NoEncontrada />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
