import { Link } from 'react-router';
import { BOTON_SECUNDARIO } from './estilos.js';
import { PaginaEditor } from './PaginaEditor.jsx';

// Un 403 o un 404 al cargar un curso del instructor: reintentar no sirve, solo queda salir.
export function CursoInaccesible({ estado, accion }) {
  const sinPermiso = estado === 403;
  return (
    <PaginaEditor
      titulo={sinPermiso ? 'Sin permiso' : 'Curso no encontrado'}
      volverA="/instructor/cursos"
      textoVolver="← Volver a mis cursos"
    >
      <p className="text-slate-600">
        {sinPermiso
          ? `Este curso es de otro instructor: no puedes ${accion}.`
          : 'El curso no existe o ya no está disponible.'}
      </p>
      <div>
        <Link to="/instructor/cursos" className={BOTON_SECUNDARIO}>
          Ir a mis cursos
        </Link>
      </div>
    </PaginaEditor>
  );
}
