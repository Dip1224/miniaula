import { z } from 'zod';

const NIVELES_LOG = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'];

const esquemaEntorno = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\/.+/),
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z
    .string()
    .regex(/^[1-9]\d*[smhd]$/)
    .default('1d'),
  CORS_ORIGIN: z
    .string()
    .transform((valor) =>
      valor
        .split(',')
        .map((origen) => origen.trim())
        .filter(Boolean),
    )
    .pipe(z.array(z.url()).min(1)),
  LOG_LEVEL: z.enum(NIVELES_LOG).default('info'),
});

function variablesInvalidas(issues) {
  return [...new Set(issues.map((issue) => String(issue.path[0])))];
}

export function cargarConfig(env = process.env) {
  const resultado = esquemaEntorno.safeParse(env);

  if (!resultado.success) {
    const variables = variablesInvalidas(resultado.error.issues);
    throw new Error(`Configuración inválida, revisa: ${variables.join(', ')}`);
  }

  const datos = resultado.data;

  return Object.freeze({
    entorno: datos.NODE_ENV,
    puerto: datos.PORT,
    baseDatosUrl: datos.DATABASE_URL,
    jwt: Object.freeze({ secreto: datos.JWT_SECRET, expiraEn: datos.JWT_EXPIRES_IN }),
    corsOrigenes: Object.freeze(datos.CORS_ORIGIN),
    nivelLog: datos.LOG_LEVEL,
  });
}
