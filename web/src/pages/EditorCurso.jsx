import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { AccionesEstado } from '../components/AccionesEstado.jsx';
import { EstadoRemoto } from '../components/EstadoRemoto.jsx';
import { FormularioCurso } from '../components/FormularioCurso.jsx';
import { interpretarErrorDeApi } from '../formularios/erroresDeApi.js';
import { useFetch } from '../hooks/useFetch.js';
import {
  actualizarCurso,
  cambiarEstadoCurso,
  crearCurso,
  eliminarCurso,
  obtenerMiCurso,
} from '../services/cursosInstructor.js';

const ID_MAXIMO = 2_147_483_647;

const AVISO = {
  ok: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  error: 'border-red-200 bg-red-50 text-red-800',
};

function esIdValido(id) {
  return /^[1-9]\d{0,9}$/.test(id) && Number(id) <= ID_MAXIMO;
}

function mensajeDeError(error) {
  return interpretarErrorDeApi(error).general ?? 'Ocurrió un error inesperado';
}

function Pagina({ titulo, children }) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6 sm:py-10">
      <Link
        to="/instructor/cursos"
        className="inline-flex min-h-11 items-center text-sm text-slate-600 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-slate-900"
      >
        ← Volver a mis cursos
      </Link>
      <h1 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">{titulo}</h1>
      <div className="mt-6 flex flex-col gap-6">{children}</div>
    </main>
  );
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
  const [curso, setCurso] = useState(cursoInicial);
  const [aviso, setAviso] = useState(null);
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
    </>
  );
}

function EditarCurso({ id }) {
  const { datos, error, cargando, recargar } = useFetch(() => obtenerMiCurso(id), [id]);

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
