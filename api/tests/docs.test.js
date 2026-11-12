import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearAppDePrueba } from './app-de-prueba.js';

const PROHIBIDOS = ['passwordHash', 'password_hash', 'indiceCorrecto'];

function respuestasDe(especificacion) {
  const operaciones = Object.values(especificacion.paths).flatMap((ruta) => Object.values(ruta));
  const esquemasDeSalida = Object.entries(especificacion.components.schemas)
    .filter(([nombre]) => !nombre.endsWith('Entrada'))
    .map(([, esquema]) => esquema);
  return [
    ...operaciones.map((operacion) => operacion.responses),
    especificacion.components.responses,
    ...esquemasDeSalida,
  ];
}

describe('documentación de la API', () => {
  it('sirve la especificación OpenAPI 3.1 con lo común', async () => {
    const respuesta = await request(crearAppDePrueba()).get('/api/openapi.json');

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.openapi).toMatch(/^3\.1/);
    expect(respuesta.body.paths['/health']).toBeDefined();
    expect(respuesta.body.components.securitySchemes.bearerAuth).toMatchObject({
      type: 'http',
      scheme: 'bearer',
    });
    expect(respuesta.body.components.schemas.Error).toBeDefined();
  });

  it('ninguna respuesta documentada expone el hash ni la respuesta correcta', async () => {
    const { body } = await request(crearAppDePrueba()).get('/api/openapi.json');
    const texto = JSON.stringify(respuestasDe(body));

    for (const prohibido of PROHIBIDOS) {
      expect(texto).not.toContain(prohibido);
    }
  });

  it('documenta los endpoints de cursos del instructor con todos sus códigos', async () => {
    const { body } = await request(crearAppDePrueba()).get('/api/openapi.json');
    const esperados = {
      '/cursos': { post: ['201', '400', '401', '403'] },
      '/cursos/{id}': {
        put: ['200', '400', '401', '403', '404'],
        delete: ['204', '400', '401', '403', '404', '422'],
      },
      '/cursos/{id}/estado': { patch: ['200', '400', '401', '403', '404', '422'] },
      '/instructor/cursos': { get: ['200', '400', '401', '403'] },
      '/instructor/cursos/{id}': { get: ['200', '400', '401', '403', '404'] },
    };

    for (const [ruta, metodos] of Object.entries(esperados)) {
      for (const [metodo, codigos] of Object.entries(metodos)) {
        const operacion = body.paths[ruta]?.[metodo];
        expect(operacion, `${metodo} ${ruta}`).toBeDefined();
        expect(Object.keys(operacion.responses).sort(), `${metodo} ${ruta}`).toEqual(codigos);
      }
    }
    for (const esquema of [
      'CursoEntrada',
      'CursoInstructor',
      'CursoInstructorDetalle',
      'LeccionInstructor',
      'EstadoEntrada',
    ]) {
      expect(body.components.schemas[esquema], esquema).toBeDefined();
    }
    expect(body.components.schemas.EstadoEntrada.properties.estado.enum).toEqual([
      'publicado',
      'archivado',
    ]);
    expect(body.components.responses.NoEncontrado).toBeDefined();
    expect(body.components.responses.ReglaDeNegocio).toBeDefined();
    expect(body.paths['/cursos/{id}'].delete.responses['422'].$ref).toBe(
      '#/components/responses/CursoConInscritos',
    );
    expect(
      body.components.responses.CursoConInscritos.content['application/json'].example.error.code,
    ).toBe('CURSO_CON_INSCRITOS');
    expect(body.components.schemas.CursoInstructor.properties).not.toHaveProperty('instructorId');
  });

  it('documenta register y login con sus códigos, incluido el 429', async () => {
    const { body } = await request(crearAppDePrueba()).get('/api/openapi.json');
    const esperados = {
      '/auth/register': ['201', '400', '409'],
      '/auth/login': ['200', '400', '401', '429'],
    };

    for (const [ruta, codigos] of Object.entries(esperados)) {
      const operacion = body.paths[ruta]?.post;
      expect(operacion, ruta).toBeDefined();
      expect(Object.keys(operacion.responses).sort(), ruta).toEqual(codigos);
    }
    expect(body.components.schemas.RegistroEntrada).toBeDefined();
    expect(body.components.schemas.LoginEntrada).toBeDefined();
  });

  it('documenta el perfil propio con sus códigos', async () => {
    const { body } = await request(crearAppDePrueba()).get('/api/openapi.json');
    const esperados = {
      '/users/me': { get: ['200', '401'], put: ['200', '400', '401', '422'] },
    };

    for (const [ruta, metodos] of Object.entries(esperados)) {
      for (const [metodo, codigos] of Object.entries(metodos)) {
        const operacion = body.paths[ruta]?.[metodo];
        expect(operacion, `${metodo} ${ruta}`).toBeDefined();
        expect(Object.keys(operacion.responses).sort(), `${metodo} ${ruta}`).toEqual(codigos);
      }
    }
    expect(body.components.schemas.PerfilEntrada).toBeDefined();
    expect(body.components.responses.PasswordActualIncorrecta).toBeDefined();
  });

  it('sirve Swagger UI en /api/docs/', async () => {
    const respuesta = await request(crearAppDePrueba()).get('/api/docs/');

    expect(respuesta.status).toBe(200);
    expect(respuesta.headers['content-type']).toMatch(/html/);
    expect(respuesta.text).toContain('swagger-ui');
  });

  it('/api/docs sin barra final también llega a Swagger UI', async () => {
    const respuesta = await request(crearAppDePrueba()).get('/api/docs');

    if (respuesta.status === 200) {
      expect(respuesta.text).toContain('swagger-ui');
    } else {
      expect(respuesta.status).toBeGreaterThanOrEqual(301);
      expect(respuesta.status).toBeLessThanOrEqual(308);
      expect(respuesta.headers.location).toMatch(/\/api\/docs\/$/);
    }
  });

  it('la CSP no obliga a pasar a https (se sirve por http en Docker)', async () => {
    const respuesta = await request(crearAppDePrueba()).get('/api/health');

    expect(respuesta.headers['content-security-policy']).toBeDefined();
    expect(respuesta.headers['content-security-policy']).not.toContain('upgrade-insecure-requests');
  });
});
