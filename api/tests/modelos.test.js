import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearConexion } from '../src/db/sequelize.js';

const { sequelize, modelos } = crearConexion(process.env.DATABASE_URL);
const { Usuario, Curso, Leccion, Pregunta, Inscripcion, Progreso } = modelos;

afterAll(async () => {
  await sequelize.close();
});

beforeAll(async () => {
  await sequelize.authenticate();
});

function crearInstructor(email = 'ana@miniaula.test') {
  return Usuario.create({ nombre: 'Ana', email, passwordHash: 'hash', rol: 'instructor' });
}

async function crearCursoCompleto() {
  const instructor = await crearInstructor();
  const curso = await Curso.create({
    titulo: 'Node desde cero',
    categoria: 'programacion',
    nivel: 'basico',
    instructorId: instructor.id,
  });
  const leccion = await Leccion.create({
    titulo: 'Quiz',
    tipo: 'cuestionario',
    orden: 1,
    notaMinima: 60,
    cursoId: curso.id,
  });
  return { instructor, curso, leccion };
}

describe('modelos', () => {
  it('un curso trae su instructor y sus lecciones', async () => {
    const { curso } = await crearCursoCompleto();

    const encontrado = await Curso.findByPk(curso.id, { include: ['instructor', 'lecciones'] });

    expect(encontrado.estado).toBe('borrador');
    expect(encontrado.instructor.nombre).toBe('Ana');
    expect(encontrado.lecciones.map((leccion) => leccion.titulo)).toEqual(['Quiz']);
  });

  it('traduce los atributos en camelCase a columnas en snake_case', async () => {
    const { curso } = await crearCursoCompleto();

    const [filas] = await sequelize.query(
      'SELECT instructor_id, creado_en FROM cursos WHERE id = ?',
      {
        replacements: [curso.id],
      },
    );

    expect(filas[0].instructor_id).toBe(curso.instructorId);
    expect(curso.creadoEn).toBeInstanceOf(Date);
  });

  it('una inscripción y su progreso quedan conectados', async () => {
    const { curso, leccion } = await crearCursoCompleto();
    const estudiante = await Usuario.create({
      nombre: 'Beto',
      email: 'beto@miniaula.test',
      passwordHash: 'hash',
      rol: 'estudiante',
    });
    const inscripcion = await Inscripcion.create({
      estudianteId: estudiante.id,
      cursoId: curso.id,
    });
    await Progreso.create({ inscripcionId: inscripcion.id, leccionId: leccion.id, intentos: 1 });

    const encontrada = await Inscripcion.findByPk(inscripcion.id, {
      include: ['estudiante', 'curso', { association: 'progresos', include: ['leccion'] }],
    });

    expect(encontrada.completado).toBe(false);
    expect(encontrada.fechaInscripcion).toBeInstanceOf(Date);
    expect(encontrada.estudiante.email).toBe('beto@miniaula.test');
    expect(encontrada.curso.id).toBe(curso.id);
    expect(encontrada.progresos[0].leccion.titulo).toBe('Quiz');
    expect(encontrada.progresos[0].actualizadoEn).toBeInstanceOf(Date);
  });
});

describe('datos que nunca salen por defecto', () => {
  it('un usuario no trae passwordHash salvo que se pida', async () => {
    const { id } = await crearInstructor();

    const normal = await Usuario.findByPk(id);
    const conHash = await Usuario.scope('conPasswordHash').findByPk(id);

    expect(normal.toJSON()).not.toHaveProperty('passwordHash');
    expect(conHash.passwordHash).toBe('hash');
  });

  it('una pregunta no trae indiceCorrecto salvo que se pida', async () => {
    const { leccion } = await crearCursoCompleto();
    const { id } = await Pregunta.create({
      enunciado: '¿2 + 2?',
      opciones: ['3', '4'],
      indiceCorrecto: 1,
      leccionId: leccion.id,
    });

    const normal = await Pregunta.findByPk(id);
    const conRespuesta = await Pregunta.scope('conRespuesta').findByPk(id);

    expect(normal.toJSON()).not.toHaveProperty('indiceCorrecto');
    expect(normal.opciones).toEqual(['3', '4']);
    expect(conRespuesta.indiceCorrecto).toBe(1);
  });
});

describe('errores de la base', () => {
  it('un email repetido llega como error de unicidad con el nombre de la regla', async () => {
    await crearInstructor();

    await expect(crearInstructor()).rejects.toMatchObject({
      name: 'SequelizeUniqueConstraintError',
      original: { constraint: 'usuarios_email_unico' },
    });
  });
});
