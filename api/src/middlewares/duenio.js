import { errorNoAutenticado, errorSinPermiso } from '../errors/auth.js';
import {
  errorNoEncontrado,
  MENSAJE_CURSO_NO_ENCONTRADO,
  MENSAJE_LECCION_NO_ENCONTRADA,
  MENSAJE_PREGUNTA_NO_ENCONTRADA,
} from '../errors/recursos.js';
import { crearRepositorioCursos } from '../modules/cursos/cursos.repository.js';
import { crearRepositorioLecciones } from '../modules/lecciones/lecciones.repository.js';
import { crearRepositorioPreguntas } from '../modules/preguntas/preguntas.repository.js';

function crearCargador(nombre, { cargar, mensajeNoEncontrado, recursos }) {
  return async (req, _res, next) => {
    const id = req.validado?.params?.id;
    if (id === undefined) {
      throw new Error(`${nombre} necesita validar({ params: esquemaParamsId }) antes en la ruta`);
    }
    if (!req.usuario) {
      throw errorNoAutenticado();
    }

    const recurso = await cargar(id);
    if (!recurso) {
      throw errorNoEncontrado(mensajeNoEncontrado);
    }
    const encontrados = recursos(recurso);
    if (encontrados.curso.instructorId !== req.usuario.id) {
      throw errorSinPermiso();
    }

    Object.assign(req, encontrados);
    next();
  };
}

export function cargarCursoPropio({ modelos }) {
  const cursos = crearRepositorioCursos(modelos);
  return crearCargador('cargarCursoPropio', {
    cargar: cursos.buscarCursoPorId,
    mensajeNoEncontrado: MENSAJE_CURSO_NO_ENCONTRADO,
    recursos: (curso) => ({ curso }),
  });
}

export function cargarLeccionPropia({ modelos }) {
  const lecciones = crearRepositorioLecciones(modelos);
  return crearCargador('cargarLeccionPropia', {
    cargar: lecciones.buscarLeccionConCurso,
    mensajeNoEncontrado: MENSAJE_LECCION_NO_ENCONTRADA,
    recursos: (leccion) => ({ leccion, curso: leccion.curso }),
  });
}

export function cargarPreguntaPropia({ modelos }) {
  const preguntas = crearRepositorioPreguntas(modelos);
  return crearCargador('cargarPreguntaPropia', {
    cargar: preguntas.buscarPreguntaConCurso,
    mensajeNoEncontrado: MENSAJE_PREGUNTA_NO_ENCONTRADA,
    recursos: (pregunta) => ({
      pregunta,
      leccion: pregunta.leccion,
      curso: pregunta.leccion.curso,
    }),
  });
}
