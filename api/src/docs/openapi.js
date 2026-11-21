import { paths as pathsAuth } from '../modules/auth/auth.docs.js';
import { paths as pathsCatalogo } from '../modules/catalogo/catalogo.docs.js';
import { paths as pathsCursos } from '../modules/cursos/cursos.docs.js';
import { paths as pathsInscripciones } from '../modules/inscripciones/inscripciones.docs.js';
import { paths as pathsLecciones } from '../modules/lecciones/lecciones.docs.js';
import { paths as pathsPanel } from '../modules/panel/panel.docs.js';
import { paths as pathsPreguntas } from '../modules/preguntas/preguntas.docs.js';
import { paths as pathsProgreso } from '../modules/progreso/progreso.docs.js';
import { paths as pathsSalud } from '../modules/salud/salud.docs.js';
import { paths as pathsUsuarios } from '../modules/usuarios/usuarios.docs.js';
import { componentes } from './componentes.js';

const PATHS_POR_MODULO = [
  pathsSalud,
  pathsAuth,
  pathsUsuarios,
  pathsCatalogo,
  pathsCursos,
  pathsLecciones,
  pathsInscripciones,
  pathsPreguntas,
  pathsProgreso,
  pathsPanel,
];

function unirPaths(modulos) {
  const paths = {};
  for (const modulo of modulos) {
    for (const [ruta, operaciones] of Object.entries(modulo)) {
      for (const metodo of Object.keys(operaciones)) {
        if (paths[ruta]?.[metodo]) {
          throw new Error(`${metodo.toUpperCase()} ${ruta} está documentado dos veces`);
        }
      }
      paths[ruta] = { ...paths[ruta], ...operaciones };
    }
  }
  return paths;
}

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
    paths: unirPaths(PATHS_POR_MODULO),
    components: componentes,
  };
}
