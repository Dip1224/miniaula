import { errorNoInscrito } from '../errors/acceso.js';
import { errorNoAutenticado } from '../errors/auth.js';
import {
  errorNoEncontrado,
  MENSAJE_CURSO_NO_ENCONTRADO,
  MENSAJE_LECCION_NO_ENCONTRADA,
} from '../errors/recursos.js';
import { crearRepositorioCursos } from '../modules/cursos/cursos.repository.js';
import { crearRepositorioLecciones } from '../modules/lecciones/lecciones.repository.js';
import { crearRepositorioProgreso } from '../modules/progreso/progreso.repository.js';

// RT-B03: el estudiante tiene que estar inscrito en el curso del recurso. Un curso en borrador no existe para el
// estudiante (404); uno archivado sigue abierto para quien ya estaba inscrito.
function crearCargadorInscrito(nombre, { cargar, mensajeNoEncontrado, recursos, modelos }) {
  const progreso = crearRepositorioProgreso(modelos);
  return async (req, _res, next) => {
    const id = req.validado?.params?.id;
    if (id === undefined) {
      throw new Error(`${nombre} necesita validar({ params: esquemaParamsId }) antes en la ruta`);
    }
    if (!req.usuario) {
      throw errorNoAutenticado();
    }

    const recurso = await cargar(id);
    const encontrados = recurso && recursos(recurso);
    if (!encontrados || encontrados.curso.estado === 'borrador') {
      throw errorNoEncontrado(mensajeNoEncontrado);
    }
    const inscripcion = await progreso.buscarInscripcion(req.usuario.id, encontrados.curso.id);
    if (!inscripcion) {
      throw errorNoInscrito();
    }

    Object.assign(req, encontrados, { inscripcion });
    next();
  };
}

export function cargarLeccionInscrita({ modelos }) {
  const lecciones = crearRepositorioLecciones(modelos);
  return crearCargadorInscrito('cargarLeccionInscrita', {
    cargar: lecciones.buscarLeccionConCurso,
    mensajeNoEncontrado: MENSAJE_LECCION_NO_ENCONTRADA,
    recursos: (leccion) => ({ leccion, curso: leccion.curso }),
    modelos,
  });
}

export function cargarCursoInscrito({ modelos }) {
  const cursos = crearRepositorioCursos(modelos);
  return crearCargadorInscrito('cargarCursoInscrito', {
    cargar: cursos.buscarCursoPorId,
    mensajeNoEncontrado: MENSAJE_CURSO_NO_ENCONTRADO,
    recursos: (curso) => ({ curso }),
    modelos,
  });
}
