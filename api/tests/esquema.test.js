import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const UNICO = '23505';
const CHECK = '23514';
const CLAVE_FORANEA = '23503';

const cliente = new pg.Client({ connectionString: process.env.DATABASE_URL });

beforeAll(async () => {
  await cliente.connect();
});

afterAll(async () => {
  await cliente.end();
});

async function insertar(sql, valores) {
  const { rows } = await cliente.query(sql, valores);
  return rows[0]?.id;
}

function crearUsuario(email = 'ana@miniaula.test', rol = 'instructor') {
  return insertar(
    'INSERT INTO usuarios (nombre, email, password_hash, rol) VALUES ($1, $2, $3, $4) RETURNING id',
    ['Ana', email, 'hash', rol],
  );
}

function crearCurso(instructorId, { categoria = 'programacion', nivel = 'basico', estado } = {}) {
  const columnas = estado ? ', estado' : '';
  const marcador = estado ? ', $5' : '';
  const valores = ['Curso', categoria, nivel, instructorId, ...(estado ? [estado] : [])];
  return insertar(
    `INSERT INTO cursos (titulo, categoria, nivel, instructor_id${columnas}) VALUES ($1, $2, $3, $4${marcador}) RETURNING id`,
    valores,
  );
}

function crearLeccion(cursoId, orden, { tipo = 'contenido', notaMinima = null } = {}) {
  return insertar(
    'INSERT INTO lecciones (titulo, tipo, orden, nota_minima, curso_id) VALUES ($1, $2, $3, $4, $5) RETURNING id',
    [`Lección ${orden}`, tipo, orden, notaMinima, cursoId],
  );
}

function crearPregunta(leccionId, opciones, indiceCorrecto) {
  return insertar(
    'INSERT INTO preguntas (enunciado, opciones, indice_correcto, leccion_id) VALUES ($1, $2, $3, $4) RETURNING id',
    ['¿Pregunta?', JSON.stringify(opciones), indiceCorrecto, leccionId],
  );
}

function crearInscripcion(estudianteId, cursoId) {
  return insertar(
    'INSERT INTO inscripciones (estudiante_id, curso_id) VALUES ($1, $2) RETURNING id',
    [estudianteId, cursoId],
  );
}

function crearProgreso(inscripcionId, leccionId, { intentos = 0, mejorNota = null } = {}) {
  return insertar(
    'INSERT INTO progresos (inscripcion_id, leccion_id, intentos, mejor_nota) VALUES ($1, $2, $3, $4) RETURNING id',
    [inscripcionId, leccionId, intentos, mejorNota],
  );
}

async function contar(tabla) {
  const { rows } = await cliente.query(`SELECT count(*)::int AS total FROM ${tabla}`);
  return rows[0].total;
}

async function cursoConLeccion() {
  const instructorId = await crearUsuario();
  const cursoId = await crearCurso(instructorId);
  const leccionId = await crearLeccion(cursoId, 1, { tipo: 'cuestionario', notaMinima: 60 });
  return { instructorId, cursoId, leccionId };
}

async function inscripcionConLeccion() {
  const { cursoId, leccionId } = await cursoConLeccion();
  const estudianteId = await crearUsuario('beto@miniaula.test', 'estudiante');
  const inscripcionId = await crearInscripcion(estudianteId, cursoId);
  return { cursoId, leccionId, inscripcionId };
}

describe('usuarios', () => {
  it('rechaza un email repetido', async () => {
    await crearUsuario();

    await expect(crearUsuario()).rejects.toMatchObject({
      code: UNICO,
      constraint: 'usuarios_email_unico',
    });
  });

  it('rechaza un email con mayúsculas', async () => {
    await expect(crearUsuario('Ana@miniaula.test')).rejects.toMatchObject({
      code: CHECK,
      constraint: 'usuarios_email_minusculas',
    });
  });

  it('rechaza un rol fuera de la lista', async () => {
    await expect(crearUsuario('ana@miniaula.test', 'admin')).rejects.toMatchObject({
      code: CHECK,
      constraint: 'usuarios_rol_valido',
    });
  });

  it('pone la fecha de creación sola', async () => {
    const id = await crearUsuario();
    const { rows } = await cliente.query('SELECT creado_en FROM usuarios WHERE id = $1', [id]);

    expect(rows[0].creado_en).toBeInstanceOf(Date);
  });
});

describe('cursos', () => {
  it('nace en borrador', async () => {
    const cursoId = await crearCurso(await crearUsuario());
    const { rows } = await cliente.query('SELECT estado FROM cursos WHERE id = $1', [cursoId]);

    expect(rows[0].estado).toBe('borrador');
  });

  it.each([
    ['categoria', { categoria: 'cocina' }, 'cursos_categoria_valida'],
    ['nivel', { nivel: 'experto' }, 'cursos_nivel_valido'],
    ['estado', { estado: 'oculto' }, 'cursos_estado_valido'],
  ])('rechaza un valor de %s fuera de la lista', async (_campo, valores, constraint) => {
    const instructorId = await crearUsuario();

    await expect(crearCurso(instructorId, valores)).rejects.toMatchObject({
      code: CHECK,
      constraint,
    });
  });

  it('rechaza un instructor que no existe', async () => {
    await expect(crearCurso(9999)).rejects.toMatchObject({
      code: CLAVE_FORANEA,
      constraint: 'cursos_instructor_fk',
    });
  });
});

describe('lecciones', () => {
  it('rechaza dos lecciones con el mismo orden en un curso', async () => {
    const cursoId = await crearCurso(await crearUsuario());
    await crearLeccion(cursoId, 1);

    await expect(crearLeccion(cursoId, 1)).rejects.toMatchObject({
      code: UNICO,
      constraint: 'lecciones_curso_orden_unico',
    });
  });

  it('permite el mismo orden en cursos distintos', async () => {
    const instructorId = await crearUsuario();
    await crearLeccion(await crearCurso(instructorId), 1);

    await expect(crearLeccion(await crearCurso(instructorId), 1)).resolves.toBeTypeOf('number');
  });

  it('permite intercambiar el orden dentro de una transacción diferida', async () => {
    const cursoId = await crearCurso(await crearUsuario());
    const primera = await crearLeccion(cursoId, 1);
    const segunda = await crearLeccion(cursoId, 2);

    await cliente.query('BEGIN');
    try {
      await cliente.query('SET CONSTRAINTS lecciones_curso_orden_unico DEFERRED');
      await cliente.query('UPDATE lecciones SET orden = 2 WHERE id = $1', [primera]);
      await cliente.query('UPDATE lecciones SET orden = 1 WHERE id = $1', [segunda]);
      await cliente.query('COMMIT');
    } catch (error) {
      await cliente.query('ROLLBACK');
      throw error;
    }

    const { rows } = await cliente.query(
      'SELECT id FROM lecciones WHERE curso_id = $1 ORDER BY orden',
      [cursoId],
    );
    expect(rows.map((fila) => fila.id)).toEqual([segunda, primera]);
  });

  it('sin diferir, un orden repetido falla en el momento', async () => {
    const cursoId = await crearCurso(await crearUsuario());
    const primera = await crearLeccion(cursoId, 1);
    await crearLeccion(cursoId, 2);

    await expect(
      cliente.query('UPDATE lecciones SET orden = 2 WHERE id = $1', [primera]),
    ).rejects.toMatchObject({ code: UNICO, constraint: 'lecciones_curso_orden_unico' });
  });

  it.each([
    ['un orden menor a 1', 0, {}, 'lecciones_orden_positivo'],
    ['un tipo fuera de la lista', 1, { tipo: 'video' }, 'lecciones_tipo_valido'],
    [
      'una nota mínima mayor a 100',
      1,
      { tipo: 'cuestionario', notaMinima: 101 },
      'lecciones_nota_minima_rango',
    ],
    [
      'una nota mínima en una lección de contenido',
      1,
      { tipo: 'contenido', notaMinima: 50 },
      'lecciones_nota_solo_cuestionario',
    ],
    [
      'un cuestionario sin nota mínima',
      1,
      { tipo: 'cuestionario' },
      'lecciones_cuestionario_con_nota',
    ],
  ])('rechaza %s', async (_caso, orden, opciones, constraint) => {
    const cursoId = await crearCurso(await crearUsuario());

    await expect(crearLeccion(cursoId, orden, opciones)).rejects.toMatchObject({
      code: CHECK,
      constraint,
    });
  });

  it('acepta un cuestionario con nota mínima y una lección de contenido sin ella', async () => {
    const cursoId = await crearCurso(await crearUsuario());

    await expect(
      crearLeccion(cursoId, 1, { tipo: 'cuestionario', notaMinima: 0 }),
    ).resolves.toBeTypeOf('number');
    await expect(crearLeccion(cursoId, 2)).resolves.toBeTypeOf('number');
  });
});

describe('preguntas', () => {
  it('acepta de 2 a 6 opciones con un índice válido', async () => {
    const { leccionId } = await cursoConLeccion();

    await expect(crearPregunta(leccionId, ['a', 'b'], 1)).resolves.toBeTypeOf('number');
    await expect(crearPregunta(leccionId, ['a', 'b', 'c', 'd', 'e', 'f'], 5)).resolves.toBeTypeOf(
      'number',
    );
  });

  it.each([
    ['una sola opción', ['a'], 0, 'preguntas_opciones_validas'],
    ['siete opciones', ['a', 'b', 'c', 'd', 'e', 'f', 'g'], 0, 'preguntas_opciones_validas'],
    ['un índice igual a la cantidad de opciones', ['a', 'b'], 2, 'preguntas_indice_valido'],
    ['un índice negativo', ['a', 'b'], -1, 'preguntas_indice_valido'],
  ])('rechaza %s', async (_caso, opciones, indice, constraint) => {
    const { leccionId } = await cursoConLeccion();

    await expect(crearPregunta(leccionId, opciones, indice)).rejects.toMatchObject({
      code: CHECK,
      constraint,
    });
  });

  it('rechaza opciones que no son una lista', async () => {
    const { leccionId } = await cursoConLeccion();

    await expect(crearPregunta(leccionId, { a: 1, b: 2 }, 0)).rejects.toMatchObject({
      code: CHECK,
    });
  });
});

describe('inscripciones y progresos', () => {
  it('rechaza inscribir dos veces al mismo estudiante en un curso', async () => {
    const { cursoId } = await cursoConLeccion();
    const estudianteId = await crearUsuario('beto@miniaula.test', 'estudiante');
    await crearInscripcion(estudianteId, cursoId);

    await expect(crearInscripcion(estudianteId, cursoId)).rejects.toMatchObject({
      code: UNICO,
      constraint: 'inscripciones_estudiante_curso_unico',
    });
  });

  it('rechaza una inscripción de un estudiante que no existe', async () => {
    const { cursoId } = await cursoConLeccion();

    await expect(crearInscripcion(9999, cursoId)).rejects.toMatchObject({
      code: CLAVE_FORANEA,
      constraint: 'inscripciones_estudiante_fk',
    });
  });

  it('una inscripción nace sin completar', async () => {
    const { inscripcionId } = await inscripcionConLeccion();
    const { rows } = await cliente.query(
      'SELECT completado, fecha_inscripcion FROM inscripciones WHERE id = $1',
      [inscripcionId],
    );

    expect(rows[0].completado).toBe(false);
    expect(rows[0].fecha_inscripcion).toBeInstanceOf(Date);
  });

  it('un progreso nace sin completar, sin intentos y sin nota', async () => {
    const { inscripcionId, leccionId } = await inscripcionConLeccion();
    const id = await insertar(
      'INSERT INTO progresos (inscripcion_id, leccion_id) VALUES ($1, $2) RETURNING id',
      [inscripcionId, leccionId],
    );
    const { rows } = await cliente.query(
      'SELECT completada, intentos, mejor_nota FROM progresos WHERE id = $1',
      [id],
    );

    expect(rows[0]).toEqual({ completada: false, intentos: 0, mejor_nota: null });
  });

  it('rechaza dos progresos de la misma lección en una inscripción', async () => {
    const { inscripcionId, leccionId } = await inscripcionConLeccion();
    await crearProgreso(inscripcionId, leccionId);

    await expect(crearProgreso(inscripcionId, leccionId)).rejects.toMatchObject({
      code: UNICO,
      constraint: 'progresos_inscripcion_leccion_unico',
    });
  });

  it.each([
    ['4 intentos', { intentos: 4 }, 'progresos_intentos_rango'],
    ['intentos negativos', { intentos: -1 }, 'progresos_intentos_rango'],
    ['una nota mayor a 100', { mejorNota: 101 }, 'progresos_mejor_nota_rango'],
  ])('rechaza %s', async (_caso, valores, constraint) => {
    const { inscripcionId, leccionId } = await inscripcionConLeccion();

    await expect(crearProgreso(inscripcionId, leccionId, valores)).rejects.toMatchObject({
      code: CHECK,
      constraint,
    });
  });
});

describe('borrados', () => {
  it('borrar un curso sin inscritos borra sus lecciones y preguntas', async () => {
    const { cursoId, leccionId } = await cursoConLeccion();
    await crearPregunta(leccionId, ['a', 'b'], 0);

    await cliente.query('DELETE FROM cursos WHERE id = $1', [cursoId]);

    expect(await contar('lecciones')).toBe(0);
    expect(await contar('preguntas')).toBe(0);
  });

  it('borrar una inscripción borra su progreso', async () => {
    const { inscripcionId, leccionId } = await inscripcionConLeccion();
    await crearProgreso(inscripcionId, leccionId);

    await cliente.query('DELETE FROM inscripciones WHERE id = $1', [inscripcionId]);

    expect(await contar('progresos')).toBe(0);
  });

  it('no deja borrar un curso con inscritos', async () => {
    const { cursoId } = await inscripcionConLeccion();

    await expect(
      cliente.query('DELETE FROM cursos WHERE id = $1', [cursoId]),
    ).rejects.toMatchObject({ code: CLAVE_FORANEA, constraint: 'inscripciones_curso_fk' });
  });

  it('no deja borrar un instructor con cursos', async () => {
    const { instructorId } = await cursoConLeccion();

    await expect(
      cliente.query('DELETE FROM usuarios WHERE id = $1', [instructorId]),
    ).rejects.toMatchObject({ code: CLAVE_FORANEA, constraint: 'cursos_instructor_fk' });
  });

  it('no deja borrar una lección con progreso', async () => {
    const { inscripcionId, leccionId } = await inscripcionConLeccion();
    await crearProgreso(inscripcionId, leccionId);

    await expect(
      cliente.query('DELETE FROM lecciones WHERE id = $1', [leccionId]),
    ).rejects.toMatchObject({ code: CLAVE_FORANEA, constraint: 'progresos_leccion_fk' });
  });
});
