import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { serializarResumenPanel } from '../src/utils/serializadores.js';
import { crearAppConBase } from './app-de-prueba.js';
import { crearCurso, crearLeccion, inscribir } from './ayudantes/cursos.js';
import { cabeceraDe, crearUsuario } from './ayudantes/sesion.js';

const { app, config, modelos, cerrar } = crearAppConBase();
const { sequelize } = modelos.Inscripcion;

afterAll(async () => {
  await cerrar();
});

const CAMPOS_RESUMEN = [
  'completados',
  'cuestionarios',
  'cursoId',
  'inscritos',
  'leccionDondeSeDetienen',
  'lecciones',
  'notaPromedio',
  'progresoPromedio',
  'sinEmpezar',
];
const CAMPOS_CUESTIONARIO = ['aprobados', 'id', 'notaPromedio', 'rendidos', 'titulo'];
const CAMPOS_LECCION = ['estudiantes', 'id', 'orden', 'titulo'];

// Crea las lecciones en orden inverso para que el orden de inserción no coincida con `orden`.
async function cursoCon(tipos, datos = {}) {
  const instructor = await crearUsuario(modelos, { rol: 'instructor' });
  const curso = await crearCurso(modelos, instructor, { estado: 'publicado', ...datos });
  const lecciones = [];
  for (let orden = tipos.length; orden >= 1; orden -= 1) {
    lecciones.unshift(
      await crearLeccion(modelos, curso, {
        orden,
        titulo: `Lección ${orden}`,
        tipo: tipos[orden - 1],
      }),
    );
  }
  return { instructor, curso, lecciones };
}

async function inscrito(curso) {
  return inscribir(modelos, await crearUsuario(modelos), curso);
}

function progreso(inscripcion, leccion, datos = {}) {
  return modelos.Progreso.create({
    inscripcionId: inscripcion.id,
    leccionId: leccion.id,
    completada: true,
    ...datos,
  });
}

async function completarHasta(inscripcion, lecciones, cantidad) {
  for (const leccion of lecciones.slice(0, cantidad)) {
    await progreso(inscripcion, leccion);
  }
}

function resumen(usuario, cursoId) {
  const peticion = request(app).get(`/api/instructor/cursos/${cursoId}/resumen`);
  return usuario ? peticion.set(cabeceraDe(usuario, config)) : peticion;
}

function leccionResumen(leccion, estudiantes) {
  return { id: leccion.id, titulo: leccion.titulo, orden: leccion.orden, estudiantes };
}

function sumaDeEstudiantes(cuerpo) {
  return cuerpo.lecciones.reduce((suma, l) => suma + l.estudiantes, 0);
}

function detenidosEsperados(cuerpo) {
  return cuerpo.inscritos - cuerpo.completados - cuerpo.sinEmpezar;
}

function masRepetida(cuerpo) {
  let ganadora = null;
  for (const leccion of cuerpo.lecciones) {
    if (leccion.estudiantes > 0 && (!ganadora || leccion.estudiantes > ganadora.estudiantes)) {
      ganadora = leccion;
    }
  }
  return ganadora;
}

async function consultasDe(peticion) {
  let total = 0;
  sequelize.addHook('beforeQuery', 'contarConsultasPanel', () => {
    total += 1;
  });
  try {
    expect((await peticion()).status).toBe(200);
  } finally {
    sequelize.removeHook('beforeQuery', 'contarConsultasPanel');
  }
  return total;
}

// Curso de 4 lecciones (contenido, cuestionario 60, contenido, cuestionario 60) con seis inscritos:
// A terminó; B, C y D empezaron y no terminaron; E y F no empezaron. Valores calculados a mano abajo.
async function escenarioMixto(datosCurso = {}) {
  const { instructor, curso, lecciones } = await cursoCon(
    ['contenido', 'cuestionario', 'contenido', 'cuestionario'],
    datosCurso,
  );
  const [l1, l2, l3, l4] = lecciones;
  const [a, b, c, d] = [
    await inscrito(curso),
    await inscrito(curso),
    await inscrito(curso),
    await inscrito(curso),
  ];
  await inscrito(curso);
  await inscrito(curso);

  // A: todo superado (100 %).
  await progreso(a, l1);
  await progreso(a, l2, { intentos: 1, mejorNota: 80 });
  await progreso(a, l3);
  await progreso(a, l4, { intentos: 2, mejorNota: 90 });
  // B: reprobó L2 dos veces (25 %, se detiene en L2).
  await progreso(b, l1);
  await progreso(b, l2, { completada: false, intentos: 2, mejorNota: 41 });
  // C: solo L1 y una fila de L2 sin intentos (25 %, se detiene en L2; no cuenta como rendido).
  await progreso(c, l1);
  await progreso(c, l2, { completada: false, intentos: 0, mejorNota: null });
  // D: L1, L2 aprobado justo y L3 (75 %, se detiene en L4).
  await progreso(d, l1);
  await progreso(d, l2, { intentos: 1, mejorNota: 60 });
  await progreso(d, l3);

  return { instructor, curso, lecciones };
}

describe('GET /api/instructor/cursos/:id/resumen — acceso', () => {
  it('sin token responde 401', async () => {
    const { curso } = await cursoCon(['contenido']);

    const respuesta = await resumen(null, curso.id);

    expect(respuesta.status).toBe(401);
    expect(respuesta.body.error.code).toBe('NO_AUTENTICADO');
  });

  it('un estudiante recibe 403', async () => {
    const { curso } = await cursoCon(['contenido']);
    const estudiante = await crearUsuario(modelos);

    const respuesta = await resumen(estudiante, curso.id);

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.error.code).toBe('SIN_PERMISO');
  });

  it('un instructor que no es el dueño recibe 403', async () => {
    const { curso } = await cursoCon(['contenido']);
    const otro = await crearUsuario(modelos, { rol: 'instructor' });

    const respuesta = await resumen(otro, curso.id);

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.error.code).toBe('SIN_PERMISO');
  });

  it('un curso inexistente responde 404', async () => {
    const instructor = await crearUsuario(modelos, { rol: 'instructor' });

    const respuesta = await resumen(instructor, 2147483647);

    expect(respuesta.status).toBe(404);
    expect(respuesta.body.error.code).toBe('NO_ENCONTRADO');
  });

  it.each(['abc', '0', '-1', '1.5'])('un id inválido (%s) responde 400', async (id) => {
    const instructor = await crearUsuario(modelos, { rol: 'instructor' });

    const respuesta = await resumen(instructor, id);

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.code).toBe('VALIDACION');
  });
});

describe('GET /api/instructor/cursos/:id/resumen — cálculo', () => {
  it('sin inscritos: conteos en 0, promedios null y todas las lecciones con 0', async () => {
    const { instructor, curso, lecciones } = await cursoCon([
      'contenido',
      'cuestionario',
      'contenido',
    ]);

    const respuesta = await resumen(instructor, curso.id);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({
      cursoId: curso.id,
      inscritos: 0,
      completados: 0,
      progresoPromedio: null,
      notaPromedio: null,
      sinEmpezar: 0,
      leccionDondeSeDetienen: null,
      cuestionarios: [
        { id: lecciones[1].id, titulo: 'Lección 2', rendidos: 0, aprobados: 0, notaPromedio: null },
      ],
      lecciones: lecciones.map((l) => leccionResumen(l, 0)),
    });
  });

  it('todos sin empezar: progreso 0, sin nota y sin lección donde se detienen', async () => {
    const { instructor, curso, lecciones } = await cursoCon(['contenido', 'contenido']);
    await inscrito(curso);
    await inscrito(curso);
    await inscrito(curso);

    const respuesta = await resumen(instructor, curso.id);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toMatchObject({
      inscritos: 3,
      completados: 0,
      progresoPromedio: 0,
      notaPromedio: null,
      sinEmpezar: 3,
      leccionDondeSeDetienen: null,
      lecciones: lecciones.map((l) => leccionResumen(l, 0)),
    });
  });

  it('mezcla de terminados, detenidos y sin empezar con valores calculados a mano', async () => {
    const { instructor, curso, lecciones } = await escenarioMixto();
    const [l1, l2, l3, l4] = lecciones;

    const respuesta = await resumen(instructor, curso.id);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({
      cursoId: curso.id,
      inscritos: 6,
      completados: 1,
      // (100 + 25 + 25 + 75 + 0 + 0) / 6 = 37,5 → 38
      progresoPromedio: 38,
      // (80 + 90 + 41 + 60) / 4 = 67,75 → 68 (la fila de C sin intentos no cuenta)
      notaPromedio: 68,
      sinEmpezar: 2,
      leccionDondeSeDetienen: leccionResumen(l2, 2),
      cuestionarios: [
        // (80 + 41 + 60) / 3 = 60,33 → 60
        { id: l2.id, titulo: 'Lección 2', rendidos: 3, aprobados: 2, notaPromedio: 60 },
        { id: l4.id, titulo: 'Lección 4', rendidos: 1, aprobados: 1, notaPromedio: 90 },
      ],
      lecciones: [
        leccionResumen(l1, 0),
        leccionResumen(l2, 2),
        leccionResumen(l3, 0),
        leccionResumen(l4, 1),
      ],
    });
  });

  it('la suma por lección es igual a los detenidos y coincide con leccionDondeSeDetienen', async () => {
    const { instructor, curso } = await escenarioMixto();

    const { body } = await resumen(instructor, curso.id);

    expect(sumaDeEstudiantes(body)).toBe(detenidosEsperados(body));
    expect(body.leccionDondeSeDetienen).toEqual(masRepetida(body));
  });

  it('en empate gana la lección de menor orden', async () => {
    const { instructor, curso, lecciones } = await cursoCon([
      'contenido',
      'contenido',
      'contenido',
    ]);
    const [, l2, l3] = lecciones;
    // Primero se inscribe el que se detiene en L3, para que el orden de llegada no decida.
    await completarHasta(await inscrito(curso), lecciones, 2);
    await completarHasta(await inscrito(curso), lecciones, 1);

    const { body } = await resumen(instructor, curso.id);

    expect(body.lecciones.map((l) => l.estudiantes)).toEqual([0, 1, 1]);
    expect(body.leccionDondeSeDetienen).toEqual(leccionResumen(l2, 1));
    expect(l3.orden).toBe(3);
  });

  it('quien empezó y reprobó la primera lección se detiene en ella', async () => {
    const { instructor, curso, lecciones } = await cursoCon(['cuestionario', 'contenido']);
    await progreso(await inscrito(curso), lecciones[0], {
      completada: false,
      intentos: 3,
      mejorNota: 20,
    });

    const { body } = await resumen(instructor, curso.id);

    expect(body).toMatchObject({
      sinEmpezar: 0,
      completados: 0,
      progresoPromedio: 0,
      notaPromedio: 20,
      leccionDondeSeDetienen: leccionResumen(lecciones[0], 1),
      cuestionarios: [{ id: lecciones[0].id, rendidos: 1, aprobados: 0, notaPromedio: 20 }],
    });
  });

  it('completados sale del avance, no de la columna inscripciones.completado', async () => {
    const { instructor, curso, lecciones } = await cursoCon(['contenido', 'contenido']);
    const terminado = await inscrito(curso);
    await completarHasta(terminado, lecciones, 2);
    const desfasado = await inscrito(curso);
    await completarHasta(desfasado, lecciones, 1);
    await modelos.Inscripcion.update({ completado: true }, { where: { id: desfasado.id } });

    const { body } = await resumen(instructor, curso.id);

    expect(body.completados).toBe(1);
    expect(body.lecciones.map((l) => l.estudiantes)).toEqual([0, 1]);
  });

  it('solo cuenta las inscripciones de ese curso', async () => {
    const { instructor, curso } = await escenarioMixto();
    const otro = await escenarioMixto();
    await inscrito(otro.curso);

    const { body } = await resumen(instructor, curso.id);

    expect(body.inscritos).toBe(6);
    expect(body.sinEmpezar).toBe(2);
  });

  it('un curso archivado sigue mostrando su panel al dueño', async () => {
    const { instructor, curso } = await escenarioMixto({ estado: 'archivado' });

    const respuesta = await resumen(instructor, curso.id);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toMatchObject({ inscritos: 6, completados: 1, progresoPromedio: 38 });
  });

  it('un curso en borrador responde 200 al dueño, sin inscritos', async () => {
    const { instructor, curso } = await cursoCon(['contenido'], { estado: 'borrador' });

    const respuesta = await resumen(instructor, curso.id);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toMatchObject({ inscritos: 0, progresoPromedio: null });
  });

  it('responde solo la lista de campos, sin datos de estudiantes ni respuestas correctas', async () => {
    const { instructor, curso } = await escenarioMixto();
    const estudiantes = await modelos.Usuario.findAll({
      where: { rol: 'estudiante' },
      order: [['id', 'DESC']],
      limit: 6,
    });

    const { body } = await resumen(instructor, curso.id);

    expect(Object.keys(body).sort()).toEqual(CAMPOS_RESUMEN);
    for (const c of body.cuestionarios) {
      expect(Object.keys(c).sort()).toEqual(CAMPOS_CUESTIONARIO);
    }
    for (const l of body.lecciones) {
      expect(Object.keys(l).sort()).toEqual(CAMPOS_LECCION);
    }
    expect(Object.keys(body.leccionDondeSeDetienen).sort()).toEqual(CAMPOS_LECCION);
    const texto = JSON.stringify(body);
    expect(texto).not.toMatch(/indiceCorrecto|passwordHash|email|estudianteId/);
    for (const estudiante of estudiantes) {
      expect(texto).not.toContain(estudiante.email);
      expect(texto).not.toContain(estudiante.nombre);
    }
  });

  it('la cantidad de consultas no crece con inscritos ni lecciones', async () => {
    const chico = await cursoCon(['contenido', 'cuestionario']);
    await completarHasta(await inscrito(chico.curso), chico.lecciones, 1);
    const grande = await cursoCon([
      'contenido',
      'cuestionario',
      'contenido',
      'cuestionario',
      'contenido',
    ]);
    for (let i = 0; i < 6; i += 1) {
      await completarHasta(await inscrito(grande.curso), grande.lecciones, i % 5);
    }

    const conUno = await consultasDe(() => resumen(chico.instructor, chico.curso.id));
    const conSeis = await consultasDe(() => resumen(grande.instructor, grande.curso.id));

    expect(conSeis).toBe(conUno);
  });
});

describe('serializarResumenPanel', () => {
  const completo = () => ({
    cursoId: 1,
    inscritos: 2,
    completados: 1,
    progresoPromedio: 50,
    notaPromedio: null,
    sinEmpezar: 0,
    leccionDondeSeDetienen: { id: 3, titulo: 'L', orden: 2, estudiantes: 1, tipo: 'contenido' },
    cuestionarios: [
      { id: 4, titulo: 'C', rendidos: 0, aprobados: 0, notaPromedio: null, indiceCorrecto: 1 },
    ],
    lecciones: [{ id: 3, titulo: 'L', orden: 2, estudiantes: 1, tipo: 'contenido' }],
    estudiantes: [{ email: 'x@y.z' }],
  });

  it('devuelve solo la lista explícita de campos', () => {
    const salida = serializarResumenPanel(completo());

    expect(Object.keys(salida).sort()).toEqual(CAMPOS_RESUMEN);
    expect(Object.keys(salida.cuestionarios[0]).sort()).toEqual(CAMPOS_CUESTIONARIO);
    expect(Object.keys(salida.lecciones[0]).sort()).toEqual(CAMPOS_LECCION);
    expect(Object.keys(salida.leccionDondeSeDetienen).sort()).toEqual(CAMPOS_LECCION);
  });

  it('acepta null en los promedios y en leccionDondeSeDetienen', () => {
    const datos = { ...completo(), progresoPromedio: null, leccionDondeSeDetienen: null };

    expect(serializarResumenPanel(datos)).toMatchObject({
      progresoPromedio: null,
      notaPromedio: null,
      leccionDondeSeDetienen: null,
    });
  });

  it.each(['inscritos', 'completados', 'sinEmpezar'])('lanza si falta %s', (campo) => {
    const datos = completo();
    delete datos[campo];

    expect(() => serializarResumenPanel(datos)).toThrow(campo);
  });

  it.each(['progresoPromedio', 'notaPromedio', 'leccionDondeSeDetienen'])(
    'lanza si %s no llega (undefined en vez de null)',
    (campo) => {
      const datos = completo();
      delete datos[campo];

      expect(() => serializarResumenPanel(datos)).toThrow(campo);
    },
  );

  it('lanza si falta un total dentro de cuestionarios o lecciones', () => {
    const sinRendidos = completo();
    delete sinRendidos.cuestionarios[0].rendidos;
    const sinAprobados = completo();
    delete sinAprobados.cuestionarios[0].aprobados;
    const sinEstudiantes = completo();
    delete sinEstudiantes.lecciones[0].estudiantes;

    expect(() => serializarResumenPanel(sinRendidos)).toThrow('rendidos');
    expect(() => serializarResumenPanel(sinAprobados)).toThrow('aprobados');
    expect(() => serializarResumenPanel(sinEstudiantes)).toThrow('estudiantes');
  });
});
