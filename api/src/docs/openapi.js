import { paths as pathsAuth } from '../modules/auth/auth.docs.js';
import { paths as pathsCursos } from '../modules/cursos/cursos.docs.js';
import { paths as pathsLecciones } from '../modules/lecciones/lecciones.docs.js';
import { paths as pathsPreguntas } from '../modules/preguntas/preguntas.docs.js';
import { paths as pathsSalud } from '../modules/salud/salud.docs.js';
import { paths as pathsUsuarios } from '../modules/usuarios/usuarios.docs.js';
import { componentes } from './componentes.js';

const PATHS_POR_MODULO = [
  pathsSalud,
  pathsAuth,
  pathsUsuarios,
  pathsCursos,
  pathsLecciones,
  pathsPreguntas,
];

export function crearEspecificacion() {
  return {
    openapi: '3.1.0',
    info: {
      title: 'MiniAula API',
      version: '0.1.0',
      description:
        'API REST de MiniAula. Los errores siempre tienen la forma { error: { code, message, details } }.',
    },
    servers: [{ url: '/api' }],
    paths: Object.assign({}, ...PATHS_POR_MODULO),
    components: componentes,
  };
}
