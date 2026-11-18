import bcrypt from 'bcrypt';
import { Sequelize } from 'sequelize';
import { afterAll, describe, expect, it } from 'vitest';
import seedDemo from '../src/db/seeders/20261116120001-cursos-demo.cjs';
import seedMinimo from '../src/db/seeders/20261109160001-usuarios-minimos.cjs';

const sequelize = new Sequelize(process.env.DATABASE_URL, { logging: false });
const queryInterface = sequelize.getQueryInterface();

afterAll(async () => {
  await sequelize.close();
});

async function sembrarTodo() {
  await seedMinimo.up(queryInterface, Sequelize);
  await seedDemo.up(queryInterface, Sequelize);
}

async function consultar(sql) {
  const [filas] = await sequelize.query(sql);
  return filas;
}

async function cursosConLecciones() {
  return consultar(`
    SELECT c.id, c.estado, u.email AS instructor,
           COUNT(l.id)::int AS lecciones,
           COUNT(l.id) FILTER (WHERE l.tipo = 'cuestionario')::int AS cuestionarios,
           COALESCE(array_agg(l.orden ORDER BY l.orden) FILTER (WHERE l.id IS NOT NULL), '{}') AS ordenes
      FROM cursos c
      JOIN usuarios u ON u.id = c.instructor_id
      LEFT JOIN lecciones l ON l.curso_id = c.id
     GROUP BY c.id, u.email
     ORDER BY c.id`);
}

describe('seed de cursos de demostración', () => {
  it('deja 2 instructores y 3 estudiantes', async () => {
    await sembrarTodo();

    const porRol = await consultar(
      'SELECT rol, COUNT(*)::int AS total FROM usuarios GROUP BY rol ORDER BY rol',
    );
    expect(porRol).toEqual([
      { rol: 'estudiante', total: 3 },
      { rol: 'instructor', total: 2 },
    ]);
  });

  it('deja 3 cursos publicados de 5 lecciones con al menos un cuestionario', async () => {
    await sembrarTodo();

    const publicados = (await cursosConLecciones()).filter((c) => c.estado === 'publicado');
    expect(publicados).toHaveLength(3);
    for (const curso of publicados) {
      expect(curso.lecciones).toBe(5);
      expect(curso.cuestionarios).toBeGreaterThanOrEqual(1);
      expect(curso.ordenes).toEqual([1, 2, 3, 4, 5]);
    }
    expect(new Set(publicados.map((c) => c.instructor)).size).toBe(2);
  });

  it('cada cuestionario tiene nota mínima y al menos una pregunta', async () => {
    await sembrarTodo();

    const cuestionarios = await consultar(`
      SELECT l.id, l.nota_minima, COUNT(p.id)::int AS preguntas
        FROM lecciones l
        LEFT JOIN preguntas p ON p.leccion_id = l.id
       WHERE l.tipo = 'cuestionario'
       GROUP BY l.id`);
    expect(cuestionarios.length).toBeGreaterThan(0);
    for (const cuestionario of cuestionarios) {
      expect(cuestionario.nota_minima).not.toBeNull();
      expect(cuestionario.preguntas).toBeGreaterThanOrEqual(1);
    }
  });

  it('deja un curso en borrador sin inscritos y con al menos 3 lecciones para reordenar', async () => {
    await sembrarTodo();

    const borradores = (await cursosConLecciones()).filter((c) => c.estado === 'borrador');
    expect(borradores).toHaveLength(1);
    expect(borradores[0].instructor).toBe('instructor@miniaula.test');
    expect(borradores[0].lecciones).toBeGreaterThanOrEqual(3);
    const inscritos = await consultar(
      `SELECT id FROM inscripciones WHERE curso_id = ${Number(borradores[0].id)}`,
    );
    expect(inscritos).toEqual([]);
  });

  it('deja un curso archivado con lecciones', async () => {
    await sembrarTodo();

    const archivados = (await cursosConLecciones()).filter((c) => c.estado === 'archivado');
    expect(archivados).toHaveLength(1);
    expect(archivados[0].lecciones).toBeGreaterThanOrEqual(1);
  });

  it('el estudiante principal no tiene inscripciones, para inscribirse en la demo', async () => {
    await sembrarTodo();

    const [estudiante] = await consultar(
      "SELECT id FROM usuarios WHERE email = 'estudiante@miniaula.test'",
    );
    expect(estudiante).toBeDefined();
    expect(await consultar('SELECT id FROM inscripciones')).not.toEqual([]);
    const propias = await consultar(`
      SELECT i.id FROM inscripciones i
        JOIN usuarios u ON u.id = i.estudiante_id
       WHERE u.email = 'estudiante@miniaula.test'`);
    expect(propias).toEqual([]);
  });

  it('deja progreso a medias, un intento reprobado y una inscripción terminada', async () => {
    await sembrarTodo();

    const [resumen] = await consultar(`
      SELECT (SELECT COUNT(*) FROM inscripciones)::int AS inscripciones,
             (SELECT COUNT(*) FROM inscripciones WHERE completado)::int AS terminadas,
             (SELECT COUNT(*) FROM progresos p JOIN lecciones l ON l.id = p.leccion_id
               WHERE p.intentos > 0 AND p.mejor_nota < l.nota_minima)::int AS reprobados`);
    expect(resumen.inscripciones).toBeGreaterThanOrEqual(2);
    expect(resumen.terminadas).toBeGreaterThanOrEqual(1);
    expect(resumen.terminadas).toBeLessThan(resumen.inscripciones);
    expect(resumen.reprobados).toBeGreaterThanOrEqual(1);
  });

  it('el progreso sembrado respeta el desbloqueo, las notas y el estado de la inscripción', async () => {
    await sembrarTodo();

    const filas = await consultar(`
      SELECT i.id AS inscripcion, i.completado, l.orden, l.tipo, l.nota_minima,
             COALESCE(p.completada, false) AS completada, p.intentos, p.mejor_nota
        FROM inscripciones i
        JOIN cursos c ON c.id = i.curso_id
        JOIN lecciones l ON l.curso_id = c.id
        LEFT JOIN progresos p ON p.inscripcion_id = i.id AND p.leccion_id = l.id
       ORDER BY i.id, l.orden`);
    const porInscripcion = Map.groupBy(filas, (fila) => fila.inscripcion);
    expect(porInscripcion.size).toBeGreaterThanOrEqual(2);
    for (const lecciones of porInscripcion.values()) {
      const completadas = lecciones.map((l) => l.completada);
      const primeraPendiente = completadas.indexOf(false);
      if (primeraPendiente !== -1) {
        expect(completadas.slice(primeraPendiente)).not.toContain(true);
      }
      expect(lecciones[0].completado).toBe(primeraPendiente === -1);
      for (const leccion of lecciones.filter((l) => l.tipo === 'cuestionario' && l.completada)) {
        expect(leccion.mejor_nota).toBeGreaterThanOrEqual(leccion.nota_minima);
      }
    }
  });

  it('correrlo dos veces no duplica usuarios, cursos, lecciones ni preguntas', async () => {
    await sembrarTodo();
    const contar = () =>
      consultar(`SELECT (SELECT COUNT(*) FROM usuarios)::int AS usuarios,
                        (SELECT COUNT(*) FROM cursos)::int AS cursos,
                        (SELECT COUNT(*) FROM lecciones)::int AS lecciones,
                        (SELECT COUNT(*) FROM preguntas)::int AS preguntas`);
    const antes = await contar();

    await sembrarTodo();

    expect(await contar()).toEqual(antes);
    expect(antes[0].cursos).toBe(5);
  });

  it('con un curso previo no inserta nada', async () => {
    await seedMinimo.up(queryInterface, Sequelize);
    await sequelize.query(`
      INSERT INTO cursos (titulo, categoria, nivel, instructor_id)
      SELECT 'Curso propio', 'otros', 'basico', id FROM usuarios WHERE rol = 'instructor'`);

    await seedDemo.up(queryInterface, Sequelize);

    expect(await consultar('SELECT titulo FROM cursos')).toEqual([{ titulo: 'Curso propio' }]);
    expect(await consultar('SELECT id FROM usuarios')).toHaveLength(2);
  });

  it('sin el seed mínimo crea también los usuarios de prueba, con bcrypt', async () => {
    await seedDemo.up(queryInterface, Sequelize);

    const usuarios = await consultar('SELECT email, password_hash FROM usuarios ORDER BY email');
    expect(usuarios.map((u) => u.email)).toEqual([
      'estudiante2@miniaula.test',
      'estudiante3@miniaula.test',
      'estudiante@miniaula.test',
      'instructor2@miniaula.test',
      'instructor@miniaula.test',
    ]);
    for (const { password_hash } of usuarios) {
      expect(password_hash).toMatch(/^\$2[aby]\$10\$/);
    }
    expect(await bcrypt.compare('MiniAula2026!', usuarios[0].password_hash)).toBe(true);
  });

  it('revertirlo no borra nada', async () => {
    await sembrarTodo();

    await seedDemo.down(queryInterface, Sequelize);

    expect(await consultar('SELECT id FROM cursos')).toHaveLength(5);
  });
});
