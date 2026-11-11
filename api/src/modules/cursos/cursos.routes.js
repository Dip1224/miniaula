import { Router } from 'express';
import { autenticar } from '../../middlewares/autenticar.js';
import { cargarCursoPropio } from '../../middlewares/duenio.js';
import { requerirRol } from '../../middlewares/requerirRol.js';
import { validar } from '../../middlewares/validar.js';
import { esquemaParamsId } from '../../utils/parametros.js';
import { crearControladorCursos } from './cursos.controller.js';
import {
  esquemaCursoEntrada,
  esquemaEstadoEntrada,
  esquemaListadoCursos,
} from './cursos.schemas.js';
import { crearServicioCursos } from './cursos.service.js';

export function crearRutasCursos({ config, modelos }) {
  const controlador = crearControladorCursos(crearServicioCursos(modelos));
  const instructor = [autenticar({ config, modelos }), requerirRol('instructor')];
  const idDeLaRuta = validar({ params: esquemaParamsId });
  const cursoPropio = cargarCursoPropio({ modelos });
  const cuerpoCurso = validar({ body: esquemaCursoEntrada });
  const rutas = Router();

  rutas.post('/cursos', ...instructor, cuerpoCurso, controlador.crear);
  rutas.put(
    '/cursos/:id',
    ...instructor,
    idDeLaRuta,
    cursoPropio,
    cuerpoCurso,
    controlador.actualizar,
  );
  rutas.delete('/cursos/:id', ...instructor, idDeLaRuta, cursoPropio, controlador.borrar);
  rutas.patch(
    '/cursos/:id/estado',
    ...instructor,
    idDeLaRuta,
    cursoPropio,
    validar({ body: esquemaEstadoEntrada }),
    controlador.cambiarEstado,
  );
  rutas.get(
    '/instructor/cursos',
    ...instructor,
    validar({ query: esquemaListadoCursos }),
    controlador.listar,
  );
  rutas.get('/instructor/cursos/:id', ...instructor, idDeLaRuta, cursoPropio, controlador.detalle);

  return rutas;
}
