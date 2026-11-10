import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { errores } from './middlewares/errores.js';
import { noEncontrado } from './middlewares/noEncontrado.js';
import { rutasSalud } from './modules/salud/salud.routes.js';

export function crearApp(config) {
  const app = express();

  app.use(
    pinoHttp({
      level: config.nivelLog,
      redact: ['req.headers.authorization', 'req.headers.cookie'],
    }),
  );
  app.use(helmet());
  app.use(cors({ origin: [...config.corsOrigenes] }));
  app.use(express.json());

  app.use('/api', rutasSalud);

  app.use(noEncontrado);
  app.use(errores);

  return app;
}
