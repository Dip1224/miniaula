import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { crearRutasDocs } from './docs/docs.routes.js';
import { errores } from './middlewares/errores.js';
import { crearLimiteLogin } from './middlewares/limiteLogin.js';
import { noEncontrado } from './middlewares/noEncontrado.js';
import { crearRutasAuth } from './modules/auth/auth.routes.js';
import { crearRutasCatalogo } from './modules/catalogo/catalogo.routes.js';
import { crearRutasCursos } from './modules/cursos/cursos.routes.js';
import { crearRutasInscripciones } from './modules/inscripciones/inscripciones.routes.js';
import { crearRutasLecciones } from './modules/lecciones/lecciones.routes.js';
import { crearRutasPanel } from './modules/panel/panel.routes.js';
import { crearRutasPreguntas } from './modules/preguntas/preguntas.routes.js';
import { crearRutasProgreso } from './modules/progreso/progreso.routes.js';
import { crearRutasSalud } from './modules/salud/salud.routes.js';
import { crearRutasUsuarios } from './modules/usuarios/usuarios.routes.js';

export function crearApp(config, { modelos } = {}) {
  if (!modelos) {
    throw new Error('crearApp necesita los modelos de la base');
  }
  const dependencias = { config, modelos };
  const app = express();

  app.use(
    pinoHttp({
      level: config.nivelLog,
      redact: ['req.headers.authorization', 'req.headers.cookie'],
    }),
  );
  app.use(
    helmet({
      contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
    }),
  );
  app.use(cors({ origin: [...config.corsOrigenes] }));
  app.use(express.json());
  app.use('/api/auth/login', crearLimiteLogin());

  app.use('/api', crearRutasDocs());
  app.use('/api', crearRutasSalud(dependencias));
  app.use('/api', crearRutasAuth(dependencias));
  app.use('/api', crearRutasUsuarios(dependencias));
  app.use('/api', crearRutasCatalogo(dependencias));
  app.use('/api', crearRutasCursos(dependencias));
  app.use('/api', crearRutasLecciones(dependencias));
  app.use('/api', crearRutasInscripciones(dependencias));
  app.use('/api', crearRutasPreguntas(dependencias));
  app.use('/api', crearRutasProgreso(dependencias));
  app.use('/api', crearRutasPanel(dependencias));

  app.use(noEncontrado);
  app.use(errores);

  return app;
}
