import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearAppDePrueba } from './app-de-prueba.js';
import {
  clavesProhibidasEnRespuestas,
  cuerposSinEjemplo,
  ejemplosInvalidos,
  validarContraEsquema,
} from './ayudantes/ejemplos.js';

const PROHIBIDOS = ['passwordHash', 'password_hash', 'indiceCorrecto'];

// Entradas y respuestas sin ejemplo todavía (RT-B10): cada PR de ejemplos quita las suyas; al vaciarse se borra.
const PENDIENTES_DE_EJEMPLO = [
  // lecciones del instructor
  'GET /instructor/lecciones/{id} 200',
  'POST /cursos/{id}/lecciones (entrada)',
  'POST /cursos/{id}/lecciones 201',
  'PATCH /cursos/{id}/lecciones/orden (entrada)',
  'PATCH /cursos/{id}/lecciones/orden 200',
  'PUT /lecciones/{id} (entrada)',
  'PUT /lecciones/{id} 200',
  // preguntas del instructor
  'POST /lecciones/{id}/preguntas (entrada)',
  'POST /lecciones/{id}/preguntas 201',
  'PUT /preguntas/{id} (entrada)',
  'PUT /preguntas/{id} 200',
  // lección y progreso del estudiante
  'GET /lecciones/{id} 200',
  'GET /cursos/{id}/progreso 200',
  'POST /lecciones/{id}/completar (entrada)',
  'POST /lecciones/{id}/completar 200',
  'POST /lecciones/{id}/intentos (entrada)',
  'POST /lecciones/{id}/intentos 201',
];
const CAMPOS_MIS_INSCRIPCIONES = ['completado', 'curso', 'fechaInscripcion', 'id', 'porcentaje'];
const CAMPOS_CURSO_MIS_INSCRIPCIONES = [
  'categoria',
  'estado',
  'id',
  'nivel',
  'titulo',
  'totalLecciones',
];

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

  it('documenta el resumen del panel con sus códigos, esquema y ejemplo', async () => {
    const { body } = await request(crearAppDePrueba()).get('/api/openapi.json');
    const operacion = body.paths['/instructor/cursos/{id}/resumen']?.get;

    expect(operacion).toBeDefined();
    expect(Object.keys(operacion.responses).sort()).toEqual(['200', '400', '401', '403', '404']);
    const contenido = operacion.responses['200'].content['application/json'];
    expect(contenido.schema).toEqual({ $ref: '#/components/schemas/ResumenPanel' });
    const esquema = body.components.schemas.ResumenPanel;
    expect(Object.keys(esquema.properties).sort()).toEqual([
      'completados',
      'cuestionarios',
      'cursoId',
      'inscritos',
      'leccionDondeSeDetienen',
      'lecciones',
      'notaPromedio',
      'progresoPromedio',
      'sinEmpezar',
    ]);
    expect([...esquema.required].sort()).toEqual(Object.keys(esquema.properties).sort());
    expect(Object.keys(contenido.example).sort()).toEqual(Object.keys(esquema.properties).sort());
    expect(body.components.schemas.ResumenCuestionario).toBeDefined();
    expect(body.components.schemas.ResumenLeccion).toBeDefined();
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

  it('documenta el límite de las contraseñas como lo valida la API: bytes o caracteres', async () => {
    const { body } = await request(crearAppDePrueba()).get('/api/openapi.json');
    const { RegistroEntrada, LoginEntrada, PerfilEntrada } = body.components.schemas;
    const enBytes = [
      RegistroEntrada.properties.password,
      LoginEntrada.properties.password,
      PerfilEntrada.properties.passwordNueva,
    ];

    for (const campo of enBytes) {
      expect(campo.maxLength).toBeUndefined();
      expect(campo.description).toBe('Hasta 72 bytes en UTF-8');
    }
    expect(PerfilEntrada.properties.passwordActual.maxLength).toBe(72);
  });

  it('documenta los endpoints de lecciones del instructor con todos sus códigos', async () => {
    const { body } = await request(crearAppDePrueba()).get('/api/openapi.json');
    const esperados = {
      '/cursos/{id}/lecciones': { post: ['201', '400', '401', '403', '404', '422'] },
      '/lecciones/{id}': {
        put: ['200', '400', '401', '403', '404', '422'],
        delete: ['204', '400', '401', '403', '404', '422'],
      },
    };

    for (const [ruta, metodos] of Object.entries(esperados)) {
      for (const [metodo, codigos] of Object.entries(metodos)) {
        const operacion = body.paths[ruta]?.[metodo];
        expect(operacion, `${metodo} ${ruta}`).toBeDefined();
        expect(Object.keys(operacion.responses).sort(), `${metodo} ${ruta}`).toEqual(codigos);
      }
    }
    const entrada = body.components.schemas.LeccionEntrada;
    expect(entrada.oneOf).toHaveLength(2);
    expect(entrada.discriminator.propertyName).toBe('tipo');
    expect(body.paths['/cursos/{id}/lecciones'].post.responses['201'].content).toEqual({
      'application/json': { schema: { $ref: '#/components/schemas/LeccionInstructor' } },
    });
    const respuestas = body.components.responses;
    const codigosDe = (nombre) => {
      const contenido = respuestas[nombre].content['application/json'];
      return contenido.examples
        ? Object.values(contenido.examples).map(({ value }) => value.error.code)
        : [contenido.example.error.code];
    };
    const referenciaDe = (ruta, metodo, codigo) =>
      body.paths[ruta][metodo].responses[codigo].$ref.split('/').pop();

    expect(codigosDe(referenciaDe('/cursos/{id}/lecciones', 'post', '422'))).toEqual([
      'LIMITE_DE_LECCIONES',
    ]);
    expect(codigosDe(referenciaDe('/lecciones/{id}', 'put', '422'))).toEqual([
      'TIPO_NO_EDITABLE',
      'CURSO_CON_AVANCE',
    ]);
    expect(codigosDe(referenciaDe('/lecciones/{id}', 'delete', '422'))).toEqual([
      'CURSO_CON_AVANCE',
      'CURSO_SIN_LECCIONES',
    ]);
    for (const metodo of ['put', 'delete']) {
      const nombre = referenciaDe('/lecciones/{id}', metodo, '404');
      expect(respuestas[nombre].content['application/json'].example.error.message).toBe(
        'Lección no encontrada',
      );
    }
  });

  it('documenta el reordenamiento de lecciones con todos sus códigos', async () => {
    const { body } = await request(crearAppDePrueba()).get('/api/openapi.json');
    const operacion = body.paths['/cursos/{id}/lecciones/orden']?.patch;

    expect(operacion).toBeDefined();
    expect(Object.keys(operacion.responses).sort()).toEqual([
      '200',
      '400',
      '401',
      '403',
      '404',
      '422',
    ]);
    expect(operacion.requestBody.content['application/json'].schema).toEqual({
      $ref: '#/components/schemas/OrdenEntrada',
    });
    const entrada = body.components.schemas.OrdenEntrada;
    expect(entrada.required).toEqual(['orden']);
    expect(entrada.properties.orden).toMatchObject({
      minItems: 1,
      maxItems: 100,
      uniqueItems: true,
    });
    const lecciones =
      operacion.responses['200'].content['application/json'].schema.properties.lecciones;
    expect(lecciones.items).toEqual({ $ref: '#/components/schemas/LeccionInstructor' });
    const nombre422 = operacion.responses['422'].$ref.split('/').pop();
    expect(
      body.components.responses[nombre422].content['application/json'].example.error.code,
    ).toBe('CURSO_CON_AVANCE');
    expect(operacion.responses['404'].$ref).toBe('#/components/responses/NoEncontrado');
  });

  it('documenta el catálogo público sin quitar lo del instructor en las mismas rutas', async () => {
    const { body } = await request(crearAppDePrueba()).get('/api/openapi.json');

    expect(Object.keys(body.paths['/cursos']).sort()).toEqual(['get', 'post']);
    expect(Object.keys(body.paths['/cursos/{id}']).sort()).toEqual(['delete', 'get', 'put']);
    expect(Object.keys(body.paths['/cursos'].get.responses).sort()).toEqual(['200', '400']);
    expect(Object.keys(body.paths['/cursos/{id}'].get.responses).sort()).toEqual([
      '200',
      '400',
      '404',
    ]);
    for (const operacion of [body.paths['/cursos'].get, body.paths['/cursos/{id}'].get]) {
      expect(operacion.security).toBeUndefined();
    }
    for (const esquema of ['CursoCatalogo', 'CursoDetalle', 'LeccionTemario']) {
      expect(body.components.schemas[esquema], esquema).toBeDefined();
    }
    expect(body.components.schemas.CursoCatalogo.properties).not.toHaveProperty('instructorId');
    expect(body.components.schemas.LeccionTemario.properties).not.toHaveProperty('contenido');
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

  it('documenta el borrado de preguntas con sus dos reglas de negocio', async () => {
    const { body } = await request(crearAppDePrueba()).get('/api/openapi.json');
    const operacion = body.paths['/preguntas/{id}']?.delete;

    expect(operacion).toBeDefined();
    expect(Object.keys(operacion.responses).sort()).toEqual([
      '204',
      '400',
      '401',
      '403',
      '404',
      '422',
    ]);
    const nombre = operacion.responses['422'].$ref.split('/').pop();
    const ejemplos = body.components.responses[nombre].content['application/json'].examples;
    expect(Object.keys(ejemplos)).toEqual(['CURSO_CON_AVANCE', 'CUESTIONARIO_SIN_PREGUNTAS']);
  });

  it('documenta lectura del dueño, crear y editar preguntas con sus reglas de negocio', async () => {
    const { body } = await request(crearAppDePrueba()).get('/api/openapi.json');
    const codigos = (operacion) => Object.keys(operacion.responses).sort();
    const ejemplos = (operacion) => {
      const nombre = operacion.responses['422'].$ref.split('/').pop();
      return Object.keys(
        body.components.responses[nombre].content['application/json'].examples ?? {},
      );
    };

    const lectura = body.paths['/instructor/lecciones/{id}']?.get;
    const crear = body.paths['/lecciones/{id}/preguntas']?.post;
    const editar = body.paths['/preguntas/{id}']?.put;

    expect(codigos(lectura)).toEqual(['200', '400', '401', '403', '404']);
    expect(codigos(crear)).toEqual(['201', '400', '401', '403', '404', '422']);
    expect(codigos(editar)).toEqual(['200', '400', '401', '403', '404', '422']);
    expect(ejemplos(crear)).toEqual(['LECCION_NO_ES_CUESTIONARIO', 'CURSO_CON_AVANCE']);
    expect(body.components.schemas.PreguntaEntrada.required).toContain('indiceCorrecto');
    expect(Object.keys(body.components.schemas.Pregunta.properties)).toEqual([
      'id',
      'enunciado',
      'opciones',
    ]);
  });

  it('documenta mis inscripciones del estudiante con sus códigos', async () => {
    const { body } = await request(crearAppDePrueba()).get('/api/openapi.json');
    const operacion = body.paths['/inscripciones/mias']?.get;

    expect(Object.keys(operacion.responses).sort()).toEqual(['200', '400', '401', '403']);
    expect(operacion.security).toEqual([{ bearerAuth: [] }]);
    expect(operacion.parameters.map((p) => p.name).sort()).toEqual(['limit', 'page']);
    const esquema = body.components.schemas.InscripcionDelEstudiante;
    expect(esquema.required.sort()).toEqual(CAMPOS_MIS_INSCRIPCIONES);
    expect(esquema.properties.curso.required.sort()).toEqual(CAMPOS_CURSO_MIS_INSCRIPCIONES);
    expect(esquema.properties.porcentaje).toMatchObject({ minimum: 0, maximum: 100 });
    expect(JSON.stringify(esquema)).not.toContain('instructorId');
  });

  it('documenta la lección y el progreso del estudiante inscrito con sus 403', async () => {
    const { body } = await request(crearAppDePrueba()).get('/api/openapi.json');
    const codigos = (operacion) => Object.keys(operacion.responses).sort();
    const ejemplos403 = (operacion) => {
      const nombre = operacion.responses['403'].$ref.split('/').pop();
      return Object.keys(body.components.responses[nombre].content['application/json'].examples);
    };

    const leccion = body.paths['/lecciones/{id}']?.get;
    const progreso = body.paths['/cursos/{id}/progreso']?.get;

    expect(codigos(leccion)).toEqual(['200', '400', '401', '403', '404']);
    expect(codigos(progreso)).toEqual(['200', '400', '401', '403', '404']);
    expect(ejemplos403(leccion)).toEqual(['SIN_PERMISO', 'NO_INSCRITO', 'LECCION_BLOQUEADA']);
    expect(ejemplos403(progreso)).toEqual(['SIN_PERMISO', 'NO_INSCRITO']);
    expect(Object.keys(body.paths['/lecciones/{id}']).sort()).toEqual(['delete', 'get', 'put']);
  });

  it('documenta completar una lección con el 403 de bloqueada y el 422 de tipo', async () => {
    const { body } = await request(crearAppDePrueba()).get('/api/openapi.json');
    const operacion = body.paths['/lecciones/{id}/completar']?.post;
    const ejemplos = (codigo) => {
      const nombre = operacion.responses[codigo].$ref.split('/').pop();
      const contenido = body.components.responses[nombre].content['application/json'];
      return contenido.examples ? Object.keys(contenido.examples) : [contenido.example.error.code];
    };

    expect(Object.keys(operacion.responses).sort()).toEqual([
      '200',
      '400',
      '401',
      '403',
      '404',
      '422',
    ]);
    expect(ejemplos('403')).toEqual(['SIN_PERMISO', 'NO_INSCRITO', 'LECCION_BLOQUEADA']);
    expect(ejemplos('422')).toEqual(['LECCION_NO_ES_CONTENIDO']);
  });

  it('documenta rendir un cuestionario con su entrada, su resultado y sus tres 422', async () => {
    const { body } = await request(crearAppDePrueba()).get('/api/openapi.json');
    const operacion = body.paths['/lecciones/{id}/intentos']?.post;
    const ejemplos = (codigo) => {
      const nombre = operacion.responses[codigo].$ref.split('/').pop();
      return Object.keys(body.components.responses[nombre].content['application/json'].examples);
    };
    const esquemaDe = (referencia) => body.components.schemas[referencia.$ref.split('/').pop()];

    expect(Object.keys(operacion.responses).sort()).toEqual([
      '201',
      '400',
      '401',
      '403',
      '404',
      '422',
    ]);
    expect(ejemplos('403')).toEqual(['SIN_PERMISO', 'NO_INSCRITO', 'LECCION_BLOQUEADA']);
    expect(ejemplos('422')).toEqual([
      'LECCION_NO_ES_CUESTIONARIO',
      'CUESTIONARIO_SIN_PREGUNTAS',
      'INTENTOS_AGOTADOS',
    ]);
    const entrada = esquemaDe(operacion.requestBody.content['application/json'].schema);
    expect(entrada.required).toEqual(['respuestas']);
    expect(entrada.properties.respuestas.items.required.sort()).toEqual(['indice', 'preguntaId']);
    const resultado = esquemaDe(operacion.responses['201'].content['application/json'].schema);
    expect(resultado.required.sort()).toEqual([
      'aprobado',
      'aprobadoEnEsteIntento',
      'cursoCompletado',
      'intento',
      'intentosRestantes',
      'mejorNota',
      'nota',
      'notaMinima',
    ]);
  });
});

describe('ejemplos de la documentación', () => {
  const leerEspecificacion = async () =>
    (await request(crearAppDePrueba()).get('/api/openapi.json')).body;

  it('cada ejemplo cumple el esquema de su entrada o respuesta', async () => {
    const invalidos = ejemplosInvalidos(await leerEspecificacion());

    expect(invalidos).toEqual([]);
  });

  it('cada entrada y respuesta con cuerpo trae ejemplo, salvo las pendientes', async () => {
    const sinEjemplo = cuerposSinEjemplo(await leerEspecificacion());

    expect(sinEjemplo.sort()).toEqual([...PENDIENTES_DE_EJEMPLO].sort());
  });

  it('ningún ejemplo de respuesta trae el hash ni la respuesta correcta', async () => {
    const halladas = clavesProhibidasEnRespuestas(await leerEspecificacion(), PROHIBIDOS);

    expect(halladas).toEqual([]);
  });
});

describe('validador de ejemplos', () => {
  const entero = { type: 'integer' };
  const objeto = {
    type: 'object',
    required: ['a'],
    additionalProperties: false,
    properties: { a: entero, b: { type: 'object', properties: { c: { enum: [1] } } } },
  };
  // [valor, esquema, cuántos errores debe dar]
  const CASOS = [
    ['a', { type: 'string' }, 0],
    ['b', { enum: ['a'] }, 1],
    [1, { type: 'string' }, 1],
    [null, { type: ['string', 'null'] }, 0],
    [false, { const: true }, 1],
    ['ab', { type: 'string', minLength: 3 }, 1],
    ['abcd', { type: 'string', maxLength: 3 }, 1],
    ['abc', { type: 'string', minLength: 3, maxLength: 3 }, 0],
    ['ab', { type: 'string', pattern: '^b' }, 1],
    [-1, { type: 'integer', minimum: 0 }, 1],
    [7, { type: 'integer', minimum: 7, maximum: 7 }, 0],
    [101, { type: 'integer', maximum: 100 }, 1],
    [[1], { type: 'array', minItems: 2 }, 1],
    [[1, 2], { type: 'array', minItems: 2, maxItems: 2 }, 0],
    [[1, 1], { type: 'array', uniqueItems: true }, 1],
    ['ab.co', { format: 'email' }, 1],
    ['2026-11-15T14:00:00.000Z', { format: 'date-time' }, 0],
    ['2026-11-15', { format: 'date-time' }, 1],
    ['2026-13-45T14:00:00Z', { format: 'date-time' }, 1],
    ['https://miniaula.test/v', { format: 'uri' }, 0],
    [{ a: 1, b: { c: 1 } }, objeto, 0],
    [0, { oneOf: [entero, { type: 'number', minimum: 1 }] }, 0],
    [5, { oneOf: [entero, { type: 'number', minimum: 1 }] }, 1],
    ['x', { oneOf: [entero, { type: 'number' }] }, 1],
    [5, { anyOf: [entero, { type: 'string' }] }, 0],
    [0, { allOf: [entero, { type: 'number', minimum: 1 }] }, 1],
    ['a', { type: 'string', description: 'x', example: 1, default: 2 }, 0],
  ];
  const errores = (valor, esquema, especificacion = {}) =>
    validarContraEsquema(valor, esquema, especificacion);

  it('acepta y rechaza según cada palabra clave', () => {
    for (const [valor, esquema, esperados] of CASOS) {
      expect(errores(valor, esquema), JSON.stringify([valor, esquema])).toHaveLength(esperados);
    }
  });

  it('dice dónde falla: campo, posición en la lista y motivo', () => {
    const lista = { type: 'array', items: { type: 'object', required: ['id'] } };

    expect(errores({}, objeto)).toEqual(['(raíz): falta «a»']);
    expect(errores({ a: 1, x: 1 }, objeto)).toEqual(['(raíz): campo no permitido «x»']);
    expect(errores([{ id: 1 }, {}], lista)).toEqual(['[1]: falta «id»']);
  });

  it('resuelve $ref y falla en voz alta con un destino, tipo o palabra clave que no conoce', () => {
    const especificacion = { components: { schemas: { Id: { type: 'integer', minimum: 1 } } } };
    const id = { $ref: '#/components/schemas/Id' };

    expect(errores(1, id, especificacion)).toEqual([]);
    expect(errores(0, id, especificacion)).toHaveLength(1);
    expect(() => errores(1, { $ref: '#/components/schemas/Falta' }, especificacion)).toThrow(
      /sin destino/,
    );
    expect(() => errores(1, { $ref: 'otro.json#/Id' })).toThrow(/sin soporte/);
    expect(() => errores(1, { type: 'integer', multipleOf: 2 })).toThrow(/multipleOf/);
    expect(() => errores({ a: 1 }, { properties: { a: { not: {} } } })).toThrow(/not/);
    expect(() => errores(1, { type: 'entero' })).toThrow(/type sin soporte/);
  });

  describe('sobre una especificación', () => {
    const cuerpo = (extra = {}, schema = {}) => ({
      content: { 'application/json': { schema, ...extra } },
    });
    const sinCuerpo = { description: 'sin cuerpo' };
    const especificacionCon = (entrada, responses, comunes = {}) => ({
      paths: { '/cosas': { post: { ...(entrada && { requestBody: entrada }), responses } } },
      components: { responses: comunes },
    });

    it('cuerposSinEjemplo lista lo que no trae example ni examples; un falsy sí cuenta y un 204 no', () => {
      const especificacion = especificacionCon(cuerpo(), {
        200: cuerpo(),
        201: cuerpo({ example: 0 }),
        203: cuerpo({ examples: { uno: { value: {} } } }),
        204: sinCuerpo,
        400: { $ref: '#/components/responses/Comun' },
      });
      especificacion.components.responses.Comun = cuerpo();

      expect(cuerposSinEjemplo(especificacion)).toEqual([
        'POST /cosas (entrada)',
        'POST /cosas 200',
        'POST /cosas 400',
      ]);
    });

    it('ejemplosInvalidos señala el cuerpo y el motivo, también dentro de examples', () => {
      const esquema = { type: 'object', required: ['n'], properties: { n: entero } };
      const especificacion = especificacionCon(cuerpo({ example: { n: 'uno' } }, esquema), {
        200: cuerpo({ example: { n: 1 } }, esquema),
        201: cuerpo({ examples: { bueno: { value: { n: 1 } }, malo: { value: {} } } }, esquema),
      });

      expect(ejemplosInvalidos(especificacion)).toEqual([
        { id: 'POST /cosas (entrada) [example]', errores: ['n: debe ser integer'] },
        { id: 'POST /cosas 201 [malo]', errores: ['(raíz): falta «n»'] },
      ]);
    });

    it('clavesProhibidasEnRespuestas mira respuestas, comunes y examples, no las entradas', () => {
      const peligroso = { lista: [{ interior: { indiceCorrecto: 1 } }] };
      const especificacion = especificacionCon(
        cuerpo({ example: { indiceCorrecto: 1 } }),
        {
          200: cuerpo({ example: peligroso }),
          201: cuerpo({ example: { id: 1 } }),
          202: cuerpo({ examples: { a: { value: { passwordHash: 'x' } } } }),
          400: { $ref: '#/components/responses/Comun' },
        },
        { Comun: cuerpo({ example: [{ indiceCorrecto: 0 }] }) },
      );

      expect(
        clavesProhibidasEnRespuestas(especificacion, ['indiceCorrecto', 'passwordHash']),
      ).toEqual([
        'POST /cosas 200: indiceCorrecto',
        'POST /cosas 202: passwordHash',
        'POST /cosas 400: indiceCorrecto',
        'components.responses.Comun: indiceCorrecto',
      ]);
    });
  });
});
