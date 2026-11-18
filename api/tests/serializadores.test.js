import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearConexion } from '../src/db/sequelize.js';
import {
  serializarCurso,
  serializarCursoCatalogo,
  serializarCursoDetalle,
  serializarCursoInstructor,
  serializarInscripcionDelEstudiante,
  serializarLeccion,
  serializarLeccionInstructor,
  serializarUsuario,
} from '../src/utils/serializadores.js';

const { sequelize, modelos } = crearConexion(process.env.DATABASE_URL);
const { Usuario, Curso, Leccion } = modelos;

beforeAll(async () => {
  await sequelize.authenticate();
});

afterAll(async () => {
  await sequelize.close();
});

describe('serializarUsuario', () => {
  it('nunca devuelve el hash, aunque la instancia lo traiga', async () => {
    const creado = await Usuario.create({
      nombre: 'Ana',
      email: 'ana@miniaula.test',
      passwordHash: 'hash-que-no-debe-salir',
      rol: 'instructor',
    });
    const conHash = await Usuario.scope('conPasswordHash').findByPk(creado.id);

    const serializado = serializarUsuario(conHash);

    expect(Object.keys(serializado).sort()).toEqual(['creadoEn', 'email', 'id', 'nombre', 'rol']);
    expect(serializado).toEqual({
      id: creado.id,
      nombre: 'Ana',
      email: 'ana@miniaula.test',
      rol: 'instructor',
      creadoEn: creado.creadoEn.toISOString(),
    });
    const texto = JSON.stringify(serializado);
    expect(texto).not.toContain('passwordHash');
    expect(texto).not.toContain('password_hash');
    expect(texto).not.toContain('hash-que-no-debe-salir');
  });

  it('acepta un objeto plano y descarta los campos que no están en la lista', () => {
    const serializado = serializarUsuario({
      id: 3,
      nombre: 'Luis',
      email: 'luis@miniaula.test',
      rol: 'estudiante',
      creadoEn: new Date('2026-11-10T14:00:00.000Z'),
      passwordHash: 'otro-hash',
      extra: 'no',
    });

    expect(serializado).toEqual({
      id: 3,
      nombre: 'Luis',
      email: 'luis@miniaula.test',
      rol: 'estudiante',
      creadoEn: '2026-11-10T14:00:00.000Z',
    });
  });
});

const CAMPOS_CURSO = ['categoria', 'creadoEn', 'descripcion', 'estado', 'id', 'nivel', 'titulo'];
const CAMPOS_LECCION = ['contenido', 'id', 'notaMinima', 'orden', 'tipo', 'titulo', 'videoUrl'];

const cursoPlano = {
  id: 4,
  titulo: 'Diseño web',
  descripcion: null,
  categoria: 'diseno',
  nivel: 'intermedio',
  estado: 'publicado',
  creadoEn: new Date('2026-11-11T10:00:00.000Z'),
  instructorId: 9,
  instructor: { id: 9, passwordHash: 'no' },
  extra: 'no',
};

const leccionPlana = {
  id: 7,
  titulo: 'Repaso',
  tipo: 'cuestionario',
  orden: 2,
  contenido: null,
  videoUrl: null,
  notaMinima: 70,
  cursoId: 4,
  preguntas: [{ id: 1, indiceCorrecto: 0 }],
};

describe('serializarCurso', () => {
  it('no devuelve instructorId aunque la instancia lo traiga', async () => {
    const instructor = await Usuario.create({
      nombre: 'Ana',
      email: 'ana@miniaula.test',
      passwordHash: 'hash',
      rol: 'instructor',
    });
    const creado = await Curso.create({
      titulo: 'Node desde cero',
      descripcion: 'Intro',
      categoria: 'programacion',
      nivel: 'basico',
      instructorId: instructor.id,
    });

    const serializado = serializarCurso(await Curso.findByPk(creado.id));

    expect(serializado).toEqual({
      id: creado.id,
      titulo: 'Node desde cero',
      descripcion: 'Intro',
      categoria: 'programacion',
      nivel: 'basico',
      estado: 'borrador',
      creadoEn: creado.creadoEn.toISOString(),
    });
  });

  it('con un objeto plano devuelve solo sus campos', () => {
    const serializado = serializarCurso(cursoPlano);

    expect(Object.keys(serializado).sort()).toEqual(CAMPOS_CURSO);
    expect(serializado.creadoEn).toBe('2026-11-11T10:00:00.000Z');
  });
});

describe('serializarCursoInstructor', () => {
  it('suma los totales como enteros aunque la base los dé como texto', () => {
    const serializado = serializarCursoInstructor({
      ...cursoPlano,
      totalLecciones: '3',
      totalInscritos: '0',
    });

    expect(Object.keys(serializado).sort()).toEqual(
      [...CAMPOS_CURSO, 'totalInscritos', 'totalLecciones'].sort(),
    );
    expect(serializado.totalLecciones).toBe(3);
    expect(serializado.totalInscritos).toBe(0);
  });

  it.each([
    ['sin totalLecciones', { totalInscritos: 0 }, /totalLecciones/],
    ['sin totalInscritos', { totalLecciones: 1 }, /totalInscritos/],
    ['con totalLecciones null', { totalLecciones: null, totalInscritos: 0 }, /totalLecciones/],
    [
      'con un total que no es número',
      { totalLecciones: 'abc', totalInscritos: 0 },
      /totalLecciones/,
    ],
    ['con un total negativo', { totalLecciones: 1, totalInscritos: -1 }, /totalInscritos/],
  ])('%s lanza un error en vez de responder null', (_caso, totales, campo) => {
    expect(() => serializarCursoInstructor({ ...cursoPlano, ...totales })).toThrow(campo);
  });
});

describe('serializarLeccion', () => {
  it('devuelve solo sus campos, sin cursoId ni preguntas', async () => {
    const instructor = await Usuario.create({
      nombre: 'Ana',
      email: 'ana@miniaula.test',
      passwordHash: 'hash',
      rol: 'instructor',
    });
    const curso = await Curso.create({
      titulo: 'Node desde cero',
      categoria: 'programacion',
      nivel: 'basico',
      instructorId: instructor.id,
    });
    const creada = await Leccion.create({
      titulo: 'Qué es Node',
      tipo: 'contenido',
      contenido: 'Texto',
      videoUrl: 'https://video.test/1',
      orden: 1,
      cursoId: curso.id,
    });

    const serializado = serializarLeccion(await Leccion.findByPk(creada.id));

    expect(serializado).toEqual({
      id: creada.id,
      titulo: 'Qué es Node',
      tipo: 'contenido',
      orden: 1,
      contenido: 'Texto',
      videoUrl: 'https://video.test/1',
      notaMinima: null,
    });
  });

  it('con un objeto plano no deja pasar indiceCorrecto', () => {
    const serializado = serializarLeccion(leccionPlana);

    expect(Object.keys(serializado).sort()).toEqual(CAMPOS_LECCION);
    expect(JSON.stringify(serializado)).not.toContain('indiceCorrecto');
  });
});

describe('serializarLeccionInstructor', () => {
  it('suma totalPreguntas como entero y rendida como booleano', () => {
    const serializado = serializarLeccionInstructor({
      ...leccionPlana,
      totalPreguntas: '2',
      rendida: true,
    });

    expect(Object.keys(serializado).sort()).toEqual(
      [...CAMPOS_LECCION, 'rendida', 'totalPreguntas'].sort(),
    );
    expect(serializado.totalPreguntas).toBe(2);
    expect(serializado.rendida).toBe(true);
    expect(JSON.stringify(serializado)).not.toContain('indiceCorrecto');
  });

  it('una lección sin intentos no está rendida', () => {
    const serializado = serializarLeccionInstructor({
      ...leccionPlana,
      totalPreguntas: '0',
      rendida: false,
    });

    expect(serializado.totalPreguntas).toBe(0);
    expect(serializado.rendida).toBe(false);
  });

  it.each([
    ['sin totalPreguntas', { rendida: false }, /totalPreguntas/],
    ['sin rendida', { totalPreguntas: 0 }, /rendida/],
    ['con rendida como texto', { totalPreguntas: 0, rendida: 'true' }, /rendida/],
  ])('%s lanza un error en vez de inventar el valor', (_caso, totales, campo) => {
    expect(() => serializarLeccionInstructor({ ...leccionPlana, ...totales })).toThrow(campo);
  });
});

describe('serializadores del catálogo', () => {
  const curso = {
    id: 4,
    titulo: 'Node',
    descripcion: null,
    categoria: 'programacion',
    nivel: 'basico',
    estado: 'publicado',
    instructorId: 9,
    creadoEn: new Date('2026-11-10T14:00:00.000Z'),
    totalLecciones: '2',
    totalInscritos: 7,
  };

  it('serializarCursoCatalogo deja solo la lista explícita', () => {
    expect(serializarCursoCatalogo(curso)).toEqual({
      id: 4,
      titulo: 'Node',
      descripcion: null,
      categoria: 'programacion',
      nivel: 'basico',
      estado: 'publicado',
      creadoEn: '2026-11-10T14:00:00.000Z',
      totalLecciones: 2,
    });
  });

  it.each([undefined, null, '', -1, 1.5])('lanza error si totalLecciones es %j', (total) => {
    expect(() => serializarCursoCatalogo({ ...curso, totalLecciones: total })).toThrow(
      /totalLecciones/,
    );
  });

  it('serializarCursoDetalle suma el temario sin contenido ni nota', () => {
    const detalle = serializarCursoDetalle(curso, [
      { id: 1, titulo: 'Intro', tipo: 'contenido', orden: 1, contenido: 'x', notaMinima: 50 },
    ]);

    expect(detalle.estado).toBe('publicado');
    expect(detalle.lecciones).toEqual([{ id: 1, titulo: 'Intro', tipo: 'contenido', orden: 1 }]);
    expect(Object.keys(detalle)).not.toContain('instructorId');
    expect(Object.keys(detalle)).not.toContain('totalInscritos');
  });
});

describe('serializarInscripcionDelEstudiante', () => {
  const inscripcion = {
    id: 3,
    estudianteId: 8,
    cursoId: 4,
    fechaInscripcion: new Date('2026-11-12T10:00:00.000Z'),
    completado: false,
    curso: {
      id: 4,
      titulo: 'Node',
      descripcion: 'Un curso corto',
      categoria: 'programacion',
      nivel: 'basico',
      estado: 'archivado',
      instructorId: 9,
      creadoEn: new Date('2026-11-10T14:00:00.000Z'),
    },
  };
  const avance = { totalLecciones: 3, porcentaje: 67, completado: false };

  it('deja solo la lista explícita, sin ids de usuarios ni descripción', () => {
    expect(serializarInscripcionDelEstudiante(inscripcion, avance)).toEqual({
      id: 3,
      fechaInscripcion: '2026-11-12T10:00:00.000Z',
      completado: false,
      porcentaje: 67,
      curso: {
        id: 4,
        titulo: 'Node',
        categoria: 'programacion',
        nivel: 'basico',
        estado: 'archivado',
        totalLecciones: 3,
      },
    });
  });

  it.each([
    ['totalLecciones', undefined],
    ['totalLecciones', null],
    ['porcentaje', undefined],
    ['porcentaje', 33.3],
    ['completado', undefined],
    ['completado', 'false'],
  ])('lanza error si %s llega como %j', (campo, valor) => {
    expect(() =>
      serializarInscripcionDelEstudiante(inscripcion, { ...avance, [campo]: valor }),
    ).toThrow(new RegExp(campo));
  });

  it('lanza error si el porcentaje pasa de 100', () => {
    expect(() =>
      serializarInscripcionDelEstudiante(inscripcion, { ...avance, porcentaje: 101 }),
    ).toThrow(/porcentaje/);
  });
});
