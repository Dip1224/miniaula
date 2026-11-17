import { Router } from 'express';
import { autenticar } from '../../middlewares/autenticar.js';
import { cargarCursoPropio, cargarLeccionPropia } from '../../middlewares/duenio.js';
import { requerirRol } from '../../middlewares/requerirRol.js';
import { validar } from '../../middlewares/validar.js';
import { esquemaParamsId } from '../../utils/parametros.js';
import { crearControladorLecciones } from './lecciones.controller.js';
import { esquemaLeccionEntrada, esquemaOrdenEntrada } from './lecciones.schemas.js';
import { crearServicioLecciones } from './lecciones.service.js';

export function crearRutasLecciones({ config, modelos }) {
  const controlador = crearControladorLecciones(crearServicioLecciones(modelos));
  const instructor = [autenticar({ config, modelos }), requerirRol('instructor')];
  const idDeLaRuta = validar({ params: esquemaParamsId });
  const leccionPropia = cargarLeccionPropia({ modelos });
  const cuerpoLeccion = validar({ body: esquemaLeccionEntrada });
  const rutas = Router();

  rutas.get(
    '/instructor/lecciones/:id',
    ...instructor,
    idDeLaRuta,
    leccionPropia,
    controlador.detalle,
  );
  rutas.post(
    '/cursos/:id/lecciones',
    ...instructor,
    idDeLaRuta,
    cargarCursoPropio({ modelos }),
    cuerpoLeccion,
    controlador.crear,
  );
  rutas.put(
    '/lecciones/:id',
    ...instructor,
    idDeLaRuta,
    leccionPropia,
    cuerpoLeccion,
    controlador.actualizar,
  );
  rutas.delete('/lecciones/:id', ...instructor, idDeLaRuta, leccionPropia, controlador.borrar);
  rutas.patch(
    '/cursos/:id/lecciones/orden',
    ...instructor,
    idDeLaRuta,
    cargarCursoPropio({ modelos }),
    validar({ body: esquemaOrdenEntrada }),
    controlador.reordenar,
  );

  return rutas;
}
