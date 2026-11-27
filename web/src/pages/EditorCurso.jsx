import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { AccionesEstado } from '../components/AccionesEstado.jsx';
import { CursoInaccesible } from '../components/CursoInaccesible.jsx';
import { EstadoRemoto } from '../components/EstadoRemoto.jsx';
import { FormularioCurso } from '../components/FormularioCurso.jsx';
import { ListaLecciones } from '../components/ListaLecciones.jsx';
import { PaginaEditor } from '../components/PaginaEditor.jsx';
import { interpretarErrorDeApi } from '../formularios/erroresDeApi.js';
import { useFetch } from '../hooks/useFetch.js';
import {
  actualizarCurso,
  cambiarEstadoCurso,
  crearCurso,
  eliminarCurso,
  obtenerMiCurso,
} from '../services/cursosInstructor.js';
import { eliminarLeccion, reordenarLecciones } from '../services/lecciones.js';
import { esIdValido } from '../utils/ids.js';
import { moverLeccion } from '../utils/ordenLecciones.js';

const AVISO = {
  ok: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  error: 'border-red-200 bg-red-50 text-red-800',
};

function mensajeDeError(error) {
  return interpretarErrorDeApi(error).general ?? 'Ocurrió un error inesperado';
}

function Pagina({ titulo, children }) {
  return (
    <PaginaEditor titulo={titulo} volverA="/instructor/cursos" textoVolver="← Volver a mis cursos">
      {children}
    </PaginaEditor>
  );
}

function sinLecciones({ lecciones: _lecciones, ...curso }) {
  return curso;
}

function renumerar(lecciones) {
  return lecciones.map((leccion, indice) => ({ ...leccion, orden: indice + 1 }));
}

function Aviso({ aviso }) {
  if (!aviso) return null;
  return (
    <p
      role={aviso.tipo === 'error' ? 'alert' : 'status'}
      className={`rounded-lg border px-4 py-3 text-sm break-words ${AVISO[aviso.tipo]}`}
    >
      {aviso.texto}
    </p>
  );
}

function CrearCurso() {
  const navigate = useNavigate();

  async function crear(datos) {
    const curso = await crearCurso(datos);
    navigate(`/instructor/cursos/${curso.id}`, { replace: true });
  }

  return (
    <Pagina titulo="Nuevo curso">
      <FormularioCurso textoEnviar="Crear curso" alEnviar={crear} />
    </Pagina>
  );
}

function DetalleCurso({ cursoInicial }) {
  const navigate = useNavigate();
  const [curso, setCurso] = useState(() => sinLecciones(cursoInicial));
  const [lecciones, setLecciones] = useState(cursoInicial.lecciones ?? []);
  const [aviso, setAviso] = useState(null);
  const [avisoLecciones, setAvisoLecciones] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  async function guardar(datos) {
    setAviso(null);
    const actualizado = await actualizarCurso(curso.id, datos);
    setCurso((previo) => ({ ...previo, ...actualizado }));
    setAviso({ tipo: 'ok', texto: 'Cambios guardados.' });
  }

  async function cambiarEstado(estado) {
    setOcupado(true);
    setAviso(null);
    try {
      const actualizado = await cambiarEstadoCurso(curso.id, estado);
      setCurso((previo) => ({ ...previo, ...actualizado }));
      setAviso({
        tipo: 'ok',
        texto: estado === 'publicado' ? 'Curso publicado.' : 'Curso archivado.',
      });
    } catch (error) {
      setAviso({ tipo: 'error', texto: mensajeDeError(error) });
    } finally {
      setOcupado(false);
    }
  }

  async function eliminar() {
    setOcupado(true);
    setAviso(null);
    try {
      await eliminarCurso(curso.id);
      navigate('/instructor/cursos', { replace: true });
    } catch (error) {
      setAviso({ tipo: 'error', texto: mensajeDeError(error) });
      setOcupado(false);
    }
  }

  // Si la lista cambió en otra pestaña, el servidor responde 400 a la permutación:
  // se trae el curso de nuevo para que el próximo intento parta de la lista real.
  async function recargarLecciones() {
    try {
      const fresco = await obtenerMiCurso(curso.id);
      setCurso((previo) => ({ ...previo, ...sinLecciones(fresco) }));
      setLecciones(fresco.lecciones ?? []);
    } catch {
      // Se queda la lista que había; el aviso ya pide volver a intentarlo.
    }
  }

  async function mover(indice, direccion) {
    const ids = lecciones.map((leccion) => leccion.id);
    const nuevoOrden = moverLeccion(ids, indice, direccion);
    if (nuevoOrden === ids) return;

    setOcupado(true);
    setAvisoLecciones(null);
    try {
      const respuesta = await reordenarLecciones(curso.id, nuevoOrden);
      setLecciones(respuesta.lecciones);
    } catch (error) {
      if (error?.response?.status === 400) {
        await recargarLecciones();
        setAvisoLecciones({
          tipo: 'error',
          texto: 'Las lecciones cambiaron; vuelve a intentarlo.',
        });
      } else {
        setAvisoLecciones({ tipo: 'error', texto: mensajeDeError(error) });
      }
    } finally {
      setOcupado(false);
    }
  }

  async function quitarLeccion(leccion) {
    setOcupado(true);
    setAvisoLecciones(null);
    try {
      await eliminarLeccion(leccion.id);
      setLecciones((previas) => renumerar(previas.filter(({ id }) => id !== leccion.id)));
      setCurso((previo) => ({ ...previo, totalLecciones: previo.totalLecciones - 1 }));
      setAvisoLecciones({ tipo: 'ok', texto: 'Lección eliminada.' });
    } catch (error) {
      setAvisoLecciones({ tipo: 'error', texto: mensajeDeError(error) });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <>
      <Aviso aviso={aviso} />
      <AccionesEstado
        curso={curso}
        ocupado={ocupado}
        alCambiarEstado={cambiarEstado}
        alEliminar={eliminar}
      />
      <FormularioCurso
        curso={curso}
        textoEnviar="Guardar cambios"
        bloqueado={ocupado}
        alEnviar={guardar}
      />
      <ListaLecciones
        cursoId={curso.id}
        lecciones={lecciones}
        conInscritos={curso.totalInscritos > 0}
        ocupado={ocupado}
        alMover={mover}
        alEliminar={quitarLeccion}
      >
        <Aviso aviso={avisoLecciones} />
      </ListaLecciones>
    </>
  );
}

function EditarCurso({ id }) {
  const { datos, error, cargando, recargar } = useFetch(() => obtenerMiCurso(id), [id]);
  const estado = error?.response?.status;

  if (estado === 403 || estado === 404) {
    return <CursoInaccesible estado={estado} accion="editarlo" />;
  }

  return (
    <Pagina titulo="Editar curso">
      <EstadoRemoto cargando={cargando} error={error} alReintentar={recargar}>
        {datos && <DetalleCurso cursoInicial={datos} />}
      </EstadoRemoto>
    </Pagina>
  );
}

export default function EditorCurso() {
  const { id } = useParams();

  if (id === undefined) return <CrearCurso />;
  if (!esIdValido(id)) {
    return (
      <Pagina titulo="Curso no encontrado">
        <p className="text-slate-600">La dirección no corresponde a ningún curso.</p>
      </Pagina>
    );
  }
  return <EditarCurso key={id} id={id} />;
}
