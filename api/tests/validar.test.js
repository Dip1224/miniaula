import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { errores } from '../src/middlewares/errores.js';
import { validar } from '../src/middlewares/validar.js';

const esquemaCurso = z.object({ titulo: z.string().trim().min(3) }).strict();

function crearAppConRuta(registrar) {
  const app = express();
  app.use(express.json());
  registrar(app);
  app.use(errores);
  return app;
}

function devolverValidado(req, res) {
  res.json(req.validado);
}

describe('validar body', () => {
  const app = crearAppConRuta((a) => {
    a.post('/cursos', validar({ body: esquemaCurso }), devolverValidado);
  });

  it('deja el body ya parseado en req.validado', async () => {
    const respuesta = await request(app).post('/cursos').send({ titulo: '  Node básico  ' });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({ body: { titulo: 'Node básico' } });
  });

  it('un campo no permitido responde 400 con su nombre', async () => {
    const respuesta = await request(app)
      .post('/cursos')
      .send({ titulo: 'Node básico', rol: 'instructor' });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body).toEqual({
      error: {
        code: 'VALIDACION',
        message: 'Datos inválidos',
        details: [{ campo: 'rol', mensaje: 'Campo no permitido' }],
      },
    });
  });

  it('sin body responde 400 por cada campo obligatorio', async () => {
    const respuesta = await request(app).post('/cursos');

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.details).toEqual([
      { campo: 'titulo', mensaje: expect.any(String) },
    ]);
  });
});

describe('validar campos anidados', () => {
  const esquema = z
    .object({
      perfil: z.object({ nombre: z.string() }).strict(),
      respuestas: z.array(z.object({ indice: z.number().int().min(0) })),
    })
    .strict();
  const app = crearAppConRuta((a) => {
    a.post('/anidado', validar({ body: esquema }), devolverValidado);
  });

  it('nombra la ruta completa de cada campo', async () => {
    const respuesta = await request(app)
      .post('/anidado')
      .send({ perfil: { nombre: 'Ana', extra: 1 }, respuestas: [{ indice: 0 }, { indice: -1 }] });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.details).toEqual(
      expect.arrayContaining([
        { campo: 'perfil.extra', mensaje: 'Campo no permitido' },
        { campo: 'respuestas.1.indice', mensaje: expect.any(String) },
      ]),
    );
  });
});

describe('validar query y params', () => {
  const app = crearAppConRuta((a) => {
    a.get(
      '/cursos/:id',
      validar({
        params: z.object({ id: z.coerce.number().int().min(1) }),
        query: z.object({ page: z.coerce.number().int().min(1).default(1) }),
      }),
      devolverValidado,
    );
    a.put(
      '/cursos/:id',
      validar({ params: z.object({ id: z.coerce.number().int().min(1) }), body: esquemaCurso }),
      devolverValidado,
    );
  });

  it('convierte la query a número sin tocar req.query', async () => {
    const respuesta = await request(app).get('/cursos/7?page=2');

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({ params: { id: 7 }, query: { page: 2 } });
  });

  it('junta los errores de todas las partes', async () => {
    const respuesta = await request(app).put('/cursos/abc').send({});

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.details.map((detalle) => detalle.campo).sort()).toEqual([
      'id',
      'titulo',
    ]);
  });
});

describe('validar dos veces en la misma ruta', () => {
  const app = crearAppConRuta((a) => {
    a.put(
      '/cursos/:id',
      validar({ params: z.object({ id: z.coerce.number().int().min(1) }) }),
      validar({ body: esquemaCurso }),
      devolverValidado,
    );
  });

  it('la segunda suma lo suyo sin borrar lo de la primera', async () => {
    const respuesta = await request(app).put('/cursos/7').send({ titulo: 'Node básico' });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({ params: { id: 7 }, body: { titulo: 'Node básico' } });
  });
});

describe('ZodError lanzado fuera de validar', () => {
  const app = crearAppConRuta((a) => {
    a.post('/servicio', (req) => {
      esquemaCurso.parse(req.body);
    });
  });

  it('el manejador de errores lo responde como 400 VALIDACION', async () => {
    const respuesta = await request(app).post('/servicio').send({ titulo: 'ab' });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.code).toBe('VALIDACION');
    expect(respuesta.body.error.details).toEqual([
      { campo: 'titulo', mensaje: expect.any(String) },
    ]);
  });
});
