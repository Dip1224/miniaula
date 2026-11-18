import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { crearAppConBase } from './app-de-prueba.js';
import { crearCurso, crearLeccion, inscribir } from './ayudantes/cursos.js';
import { cabeceraDe, crearUsuario } from './ayudantes/sesion.js';

const { app, config, modelos, cerrar } = crearAppConBase();
const { sequelize } = modelos.Inscripcion;

afterAll(async () => {
  await cerrar();
});

const CAMPOS_INSCRIPCION = ['completado', 'curso', 'fechaInscripcion', 'id', 'porcentaje'];
const CAMPOS_CURSO = ['categoria', 'estado', 'id', 'nivel', 'titulo', 'totalLecciones'];

async function cursoConLecciones(cantidad, datos = {}) {
  const instructor = await crearUsuario(modelos, { rol: 'instructor' });
  const curso = await crearCurso(modelos, instructor, { estado: 'publicado', ...datos });
  const lecciones = [];
  for (let orden = 1; orden <= cantidad; orden += 1) {
    lecciones.push(await crearLeccion(modelos, curso, { orden }));
  }
  return { instructor, curso, lecciones };
}

function completar(inscripcion, leccion) {
  return modelos.Progreso.create({
    inscripcionId: inscripcion.id,
    leccionId: leccion.id,
    completada: true,
  });
}

function fijarFecha(inscripcion, fecha) {
  return sequelize.query('UPDATE inscripciones SET fecha_inscripcion = :fecha WHERE id = :id', {
    replacements: { fecha, id: inscripcion.id },
  });
}

function misInscripciones(usuario, consulta = {}) {
  const peticion = request(app).get('/api/inscripciones/mias').query(consulta);
  return usuario ? peticion.set(cabeceraDe(usuario, config)) : peticion;
}

async function inscripcionCon(estudiante, cantidadDeLecciones, completadas = 0) {
  const { curso, lecciones } = await cursoConLecciones(cantidadDeLecciones);
  const inscripcion = await inscribir(modelos, estudiante, curso);
  for (const leccion of lecciones.slice(0, completadas)) {
    await completar(inscripcion, leccion);
  }
  return { curso, lecciones, inscripcion };
}

async function consultasDe(peticion) {
  let total = 0;
  sequelize.addHook('beforeQuery', 'contarConsultas', () => {
    total += 1;
  });
  try {
    expect((await peticion()).status).toBe(200);
  } finally {
    sequelize.removeHook('beforeQuery', 'contarConsultas');
  }
  return total;
}

describe('GET /api/inscripciones/mias', () => {
  it('sin token responde 401', async () => {
    const respuesta = await misInscripciones();

    expect(respuesta.status).toBe(401);
    expect(respuesta.body.error.code).toBe('NO_AUTENTICADO');
  });

  it('un instructor recibe 403', async () => {
    const instructor = await crearUsuario(modelos, { rol: 'instructor' });

    const respuesta = await misInscripciones(instructor);

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.error.code).toBe('SIN_PERMISO');
  });

  it('un estudiante sin inscripciones recibe una lista vacía', async () => {
    const estudiante = await crearUsuario(modelos);

    const respuesta = await misInscripciones(estudiante);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({
      data: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });
  });

  it('cada inscripción trae solo su lista de campos y el resumen del curso', async () => {
    const estudiante = await crearUsuario(modelos);
    const { curso, inscripcion } = await inscripcionCon(estudiante, 2);

    const respuesta = await misInscripciones(estudiante);

    expect(respuesta.status).toBe(200);
    const [item] = respuesta.body.data;
    expect(Object.keys(item).sort()).toEqual(CAMPOS_INSCRIPCION);
    expect(Object.keys(item.curso).sort()).toEqual(CAMPOS_CURSO);
    expect(item).toEqual({
      id: inscripcion.id,
      fechaInscripcion: inscripcion.fechaInscripcion.toISOString(),
      completado: false,
      porcentaje: 0,
      curso: {
        id: curso.id,
        titulo: curso.titulo,
        categoria: 'programacion',
        nivel: 'basico',
        estado: 'publicado',
        totalLecciones: 2,
      },
    });
    const texto = JSON.stringify(respuesta.body);
    for (const prohibido of ['estudianteId', 'instructorId', 'passwordHash', 'indiceCorrecto']) {
      expect(texto).not.toContain(prohibido);
    }
  });

  it('ordena de la más reciente a la más vieja y desempata por id', async () => {
    const estudiante = await crearUsuario(modelos);
    const vieja = (await inscripcionCon(estudiante, 1)).inscripcion;
    const empateA = (await inscripcionCon(estudiante, 1)).inscripcion;
    const empateB = (await inscripcionCon(estudiante, 1)).inscripcion;
    const nueva = (await inscripcionCon(estudiante, 1)).inscripcion;
    await fijarFecha(nueva, '2026-11-03T00:00:00.000Z');
    await fijarFecha(empateA, '2026-11-02T00:00:00.000Z');
    await fijarFecha(empateB, '2026-11-02T00:00:00.000Z');
    await fijarFecha(vieja, '2026-11-01T00:00:00.000Z');

    const { body } = await misInscripciones(estudiante);

    expect(body.data.map((i) => i.id)).toEqual([nueva.id, empateB.id, empateA.id, vieja.id]);
  });

  it('pagina con page y limit; una página fuera de rango viene vacía con el total', async () => {
    const estudiante = await crearUsuario(modelos);
    const ids = [];
    for (let dia = 1; dia <= 5; dia += 1) {
      const { inscripcion } = await inscripcionCon(estudiante, 1);
      await fijarFecha(inscripcion, `2026-11-0${dia}T00:00:00.000Z`);
      ids.unshift(inscripcion.id);
    }

    const segunda = await misInscripciones(estudiante, { page: 2, limit: 2 });
    const fuera = await misInscripciones(estudiante, { page: 9, limit: 2 });

    expect(segunda.status).toBe(200);
    expect(segunda.body.data.map((i) => i.id)).toEqual(ids.slice(2, 4));
    expect(segunda.body.meta).toEqual({ page: 2, limit: 2, total: 5, totalPages: 3 });
    expect(fuera.status).toBe(200);
    expect(fuera.body.data).toEqual([]);
    expect(fuera.body.meta).toEqual({ page: 9, limit: 2, total: 5, totalPages: 3 });
  });

  it('solo devuelve las inscripciones del estudiante del token (RN-08)', async () => {
    const estudiante = await crearUsuario(modelos);
    const otro = await crearUsuario(modelos);
    const { curso, inscripcion } = await inscripcionCon(estudiante, 2);
    const ajena = await inscribir(modelos, otro, curso);
    await inscripcionCon(otro, 1);
    const [primera] = await modelos.Leccion.findAll({ where: { cursoId: curso.id } });
    await completar(ajena, primera);

    const { body } = await misInscripciones(estudiante, { estudianteId: otro.id });

    expect(body.data.map((i) => i.id)).toEqual([inscripcion.id]);
    expect(body.meta.total).toBe(1);
    expect(body.data[0].porcentaje).toBe(0);
  });

  it('calcula el porcentaje como superadas / total, entero de 0 a 100', async () => {
    const estudiante = await crearUsuario(modelos);
    const nada = await inscripcionCon(estudiante, 3, 0);
    const tercio = await inscripcionCon(estudiante, 3, 1);
    const dosTercios = await inscripcionCon(estudiante, 3, 2);
    const todo = await inscripcionCon(estudiante, 2, 2);

    const { body } = await misInscripciones(estudiante);
    const porId = new Map(body.data.map((i) => [i.id, i]));

    expect(porId.get(nada.inscripcion.id)).toMatchObject({ porcentaje: 0, completado: false });
    expect(porId.get(tercio.inscripcion.id)).toMatchObject({ porcentaje: 33, completado: false });
    expect(porId.get(dosTercios.inscripcion.id)).toMatchObject({
      porcentaje: 67,
      completado: false,
    });
    expect(porId.get(todo.inscripcion.id)).toMatchObject({ porcentaje: 100, completado: true });
  });

  it('un cuestionario rendido sin aprobar no cuenta como superado', async () => {
    const estudiante = await crearUsuario(modelos);
    const instructor = await crearUsuario(modelos, { rol: 'instructor' });
    const curso = await crearCurso(modelos, instructor, { estado: 'publicado' });
    const cuestionario = await crearLeccion(modelos, curso, { orden: 1, tipo: 'cuestionario' });
    await crearLeccion(modelos, curso, { orden: 2 });
    const inscripcion = await inscribir(modelos, estudiante, curso);
    await modelos.Progreso.create({
      inscripcionId: inscripcion.id,
      leccionId: cuestionario.id,
      completada: false,
      intentos: 1,
      mejorNota: 40,
    });

    const { body } = await misInscripciones(estudiante);

    expect(body.data[0]).toMatchObject({ porcentaje: 0, curso: { totalLecciones: 2 } });
  });

  it('un curso sin lecciones da 0 % y 0 lecciones, sin romper', async () => {
    const estudiante = await crearUsuario(modelos);
    await inscripcionCon(estudiante, 0);

    const respuesta = await misInscripciones(estudiante);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.data[0]).toMatchObject({
      porcentaje: 0,
      completado: false,
      curso: { totalLecciones: 0 },
    });
  });

  it('incluye los cursos archivados en los que ya estaba inscrito', async () => {
    const estudiante = await crearUsuario(modelos);
    const { curso, inscripcion } = await inscripcionCon(estudiante, 2, 1);
    await curso.update({ estado: 'archivado' });

    const { body } = await misInscripciones(estudiante);

    expect(body.data).toHaveLength(1);
    expect(body.data[0]).toMatchObject({
      id: inscripcion.id,
      porcentaje: 50,
      curso: { id: curso.id, estado: 'archivado' },
    });
  });

  it('una inscripción en un curso en borrador no rompe el listado', async () => {
    const estudiante = await crearUsuario(modelos);
    const { curso } = await cursoConLecciones(1, { estado: 'borrador' });
    await inscribir(modelos, estudiante, curso);

    const respuesta = await misInscripciones(estudiante);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.data).toHaveLength(respuesta.body.meta.total);
  });

  it('agregar una lección al curso baja el porcentaje y reabre el curso', async () => {
    const estudiante = await crearUsuario(modelos);
    const { curso } = await cursoConLecciones(2);
    const inscripcion = await inscribir(modelos, estudiante, curso);
    for (const leccion of await modelos.Leccion.findAll({ where: { cursoId: curso.id } })) {
      await completar(inscripcion, leccion);
    }
    const antes = await misInscripciones(estudiante);
    const instructor = await modelos.Usuario.findByPk(curso.instructorId);

    const alta = await request(app)
      .post(`/api/cursos/${curso.id}/lecciones`)
      .set(cabeceraDe(instructor, config))
      .send({ tipo: 'contenido', titulo: 'Lección nueva', contenido: 'Más texto' });
    const despues = await misInscripciones(estudiante);

    expect(antes.body.data[0]).toMatchObject({ porcentaje: 100, completado: true });
    expect(alta.status).toBe(201);
    expect(despues.body.data[0]).toMatchObject({
      porcentaje: 67,
      completado: false,
      curso: { totalLecciones: 3 },
    });
  });

  it.each([[{ page: 0 }], [{ page: 'x' }], [{ limit: 0 }], [{ limit: 51 }]])(
    'un parámetro inválido (%j) responde 400 VALIDACION',
    async (consulta) => {
      const estudiante = await crearUsuario(modelos);

      const respuesta = await misInscripciones(estudiante, consulta);

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.error.code).toBe('VALIDACION');
    },
  );

  it('acepta limit 50, el máximo', async () => {
    const estudiante = await crearUsuario(modelos);

    const respuesta = await misInscripciones(estudiante, { limit: 50 });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.meta.limit).toBe(50);
  });

  it('la cantidad de consultas no crece con la cantidad de cursos', async () => {
    const conUno = await crearUsuario(modelos);
    const conCuatro = await crearUsuario(modelos);
    await inscripcionCon(conUno, 2, 1);
    for (let i = 0; i < 4; i += 1) {
      await inscripcionCon(conCuatro, 3, 2);
    }

    const consultasConUno = await consultasDe(() => misInscripciones(conUno));
    const consultasConCuatro = await consultasDe(() => misInscripciones(conCuatro));

    expect(consultasConCuatro).toBe(consultasConUno);
  });
});
