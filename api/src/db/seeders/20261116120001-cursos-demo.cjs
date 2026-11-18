const bcrypt = require('bcrypt');

const CONTRASENA_DE_PRUEBA = 'MiniAula2026!';
const COSTO_BCRYPT = 10;

const USUARIOS = [
  { clave: 'ana', nombre: 'Ana Instructora', email: 'instructor@miniaula.test', rol: 'instructor' },
  {
    clave: 'carla',
    nombre: 'Carla Instructora',
    email: 'instructor2@miniaula.test',
    rol: 'instructor',
  },
  {
    clave: 'beto',
    nombre: 'Beto Estudiante',
    email: 'estudiante@miniaula.test',
    rol: 'estudiante',
  },
  {
    clave: 'dana',
    nombre: 'Dana Estudiante',
    email: 'estudiante2@miniaula.test',
    rol: 'estudiante',
  },
  { clave: 'eli', nombre: 'Eli Estudiante', email: 'estudiante3@miniaula.test', rol: 'estudiante' },
];

const contenido = (titulo, texto) => ({ tipo: 'contenido', titulo, contenido: texto });
const cuestionario = (titulo, notaMinima, preguntas) => ({
  tipo: 'cuestionario',
  titulo,
  notaMinima,
  preguntas,
});
const pregunta = (enunciado, opciones, indiceCorrecto) => ({ enunciado, opciones, indiceCorrecto });

const CURSOS = [
  {
    clave: 'js',
    instructor: 'ana',
    estado: 'publicado',
    titulo: 'JavaScript desde cero',
    descripcion: 'Variables, funciones y arreglos para dar tus primeros pasos en la web.',
    categoria: 'programacion',
    nivel: 'basico',
    lecciones: [
      contenido(
        'Qué es JavaScript',
        'JavaScript es el lenguaje que da comportamiento a las páginas web. Corre en el navegador y también en el servidor con Node.js.',
      ),
      contenido(
        'Variables y tipos',
        'Con let y const se guardan valores. Los tipos básicos son número, texto, booleano, null y undefined.',
      ),
      cuestionario('Repaso de variables', 60, [
        pregunta(
          '¿Qué palabra declara una variable que no se reasigna?',
          ['var', 'let', 'const'],
          2,
        ),
        pregunta('¿Qué tipo tiene el valor true?', ['Número', 'Booleano', 'Texto'], 1),
        pregunta(
          '¿Dónde corre JavaScript además del navegador?',
          ['Node.js', 'Excel', 'Ninguno'],
          0,
        ),
      ]),
      contenido(
        'Funciones',
        'Una función agrupa pasos que se repiten. Recibe parámetros y puede devolver un valor con return.',
      ),
      cuestionario('Repaso de funciones', 70, [
        pregunta('¿Qué devuelve una función sin return?', ['0', 'undefined', 'null'], 1),
        pregunta(
          '¿Cómo se llaman los valores que recibe una función?',
          ['Parámetros', 'Claves', 'Índices'],
          0,
        ),
        pregunta('¿Una función se puede llamar varias veces?', ['No', 'Solo dos veces', 'Sí'], 2),
      ]),
    ],
  },
  {
    clave: 'accesible',
    instructor: 'ana',
    estado: 'publicado',
    titulo: 'Diseño de interfaces accesibles',
    descripcion: 'Contraste, foco y textos alternativos para que todos puedan usar tu interfaz.',
    categoria: 'diseno',
    nivel: 'intermedio',
    lecciones: [
      contenido(
        'Por qué importa la accesibilidad',
        'Una interfaz accesible funciona con teclado, con lectores de pantalla y con poca visión. Beneficia a todos los usuarios.',
      ),
      contenido(
        'Contraste de color',
        'El texto normal necesita un contraste de al menos 4.5 a 1 con su fondo. Nunca uses solo el color para transmitir información.',
      ),
      cuestionario('Repaso de contraste', 60, [
        pregunta('¿Qué contraste mínimo pide el texto normal?', ['2 a 1', '4.5 a 1', '10 a 1'], 1),
        pregunta('¿Alcanza el color solo para marcar un error?', ['Sí', 'No'], 1),
        pregunta('¿A quién beneficia la accesibilidad?', ['Solo a personas ciegas', 'A todos'], 1),
      ]),
      contenido(
        'Foco y teclado',
        'Todo lo que se puede tocar se tiene que poder alcanzar con Tab y ver con un indicador de foco claro.',
      ),
      cuestionario('Repaso de teclado', 70, [
        pregunta('¿Con qué tecla se recorre una interfaz?', ['Tab', 'Esc', 'F5'], 0),
        pregunta('¿Se puede ocultar el indicador de foco sin reemplazarlo?', ['Sí', 'No'], 1),
      ]),
    ],
  },
  {
    clave: 'ingles',
    instructor: 'carla',
    estado: 'publicado',
    titulo: 'Inglés para reuniones de trabajo',
    descripcion: 'Frases útiles para presentarte, opinar y cerrar acuerdos en inglés.',
    categoria: 'idiomas',
    nivel: 'basico',
    lecciones: [
      contenido(
        'Presentarte',
        'Para presentarte alcanza con tu nombre y tu rol: "Hi, I am Ana, I work as a designer".',
      ),
      contenido(
        'Dar tu opinión',
        'Frases para opinar con cortesía: "I think that…", "In my opinion…", "I agree" e "I am not sure about that".',
      ),
      cuestionario('Repaso de frases', 60, [
        pregunta('¿Cómo se dice "estoy de acuerdo"?', ['I agree', 'I am agree', 'I agreeing'], 0),
        pregunta('¿Qué frase introduce una opinión?', ['See you', 'In my opinion', 'Thank you'], 1),
        pregunta('¿Qué datos alcanzan para presentarte?', ['Nombre y rol', 'Dirección', 'Edad'], 0),
      ]),
      contenido(
        'Cerrar acuerdos',
        'Al final, resume lo acordado: "So, we agree that…" y confirma los próximos pasos con fechas.',
      ),
      cuestionario('Repaso final', 70, [
        pregunta(
          '¿Con qué frase se resume un acuerdo?',
          ['So, we agree that…', 'Good morning', 'Sorry'],
          0,
        ),
        pregunta('¿Qué se confirma al cerrar?', ['El clima', 'Los próximos pasos', 'Nada'], 1),
        pregunta('¿"Next steps" significa…?', ['Próximos pasos', 'Escaleras', 'Pasos atrás'], 0),
      ]),
    ],
  },
  {
    clave: 'git',
    instructor: 'ana',
    estado: 'borrador',
    titulo: 'Git en equipo',
    descripcion: 'Ramas, pull requests y revisiones para trabajar de a dos sin pisarse.',
    categoria: 'programacion',
    nivel: 'intermedio',
    lecciones: [
      contenido(
        'Ramas',
        'Cada cambio vive en su rama hasta que se revisa y se integra a la principal.',
      ),
      contenido(
        'Pull requests',
        'Un pull request pide integrar una rama y deja un lugar para la revisión.',
      ),
      cuestionario('Repaso de Git', 60, [
        pregunta('¿Dónde vive un cambio antes de revisarse?', ['En su rama', 'En main'], 0),
        pregunta(
          '¿Para qué sirve un pull request?',
          ['Para borrar ramas', 'Para pedir revisión'],
          1,
        ),
      ]),
    ],
  },
  {
    clave: 'excel',
    instructor: 'carla',
    estado: 'archivado',
    titulo: 'Excel para presupuestos personales',
    descripcion: 'Una planilla simple para ordenar ingresos y gastos del mes.',
    categoria: 'negocios',
    nivel: 'basico',
    lecciones: [
      contenido(
        'Tu primera planilla',
        'Una columna para ingresos, otra para gastos y una fila con los totales.',
      ),
      cuestionario('Repaso de planillas', 60, [
        pregunta('¿Qué función suma un rango?', ['SUMA', 'CONTAR', 'SI'], 0),
        pregunta('¿Dónde van los totales?', ['En una fila aparte', 'En ningún lado'], 0),
      ]),
    ],
  },
];

// Progreso consistente con el desbloqueo: nadie completa una lección sin completar la anterior, y un cuestionario
// solo está completado si su mejor nota alcanza la mínima. El estudiante principal queda sin inscripciones.
const INSCRIPCIONES = [
  {
    estudiante: 'dana',
    curso: 'js',
    progreso: [
      { orden: 1, completada: true },
      { orden: 2, completada: true },
      { orden: 3, completada: false, intentos: 1, mejorNota: 33 },
    ],
  },
  { estudiante: 'eli', curso: 'js', progreso: [{ orden: 1, completada: true }] },
  {
    estudiante: 'eli',
    curso: 'ingles',
    progreso: [
      { orden: 1, completada: true },
      { orden: 2, completada: true },
      { orden: 3, completada: true, intentos: 2, mejorNota: 100 },
      { orden: 4, completada: true },
      { orden: 5, completada: true, intentos: 1, mejorNota: 100 },
    ],
  },
  { estudiante: 'dana', curso: 'excel', progreso: [{ orden: 1, completada: true }] },
];

async function insertar(sequelize, transaction, sql, replacements) {
  const [filas] = await sequelize.query(sql, { replacements, transaction });
  return filas;
}

async function hayCursos(sequelize) {
  const [filas] = await sequelize.query('SELECT EXISTS (SELECT 1 FROM cursos) AS hay');
  return filas[0].hay;
}

async function sembrarUsuarios(sequelize, transaction) {
  const passwordHash = await bcrypt.hash(CONTRASENA_DE_PRUEBA, COSTO_BCRYPT);
  const ids = {};
  for (const { clave, nombre, email, rol } of USUARIOS) {
    await insertar(
      sequelize,
      transaction,
      `INSERT INTO usuarios (nombre, email, password_hash, rol)
       VALUES (:nombre, :email, :passwordHash, :rol)
       ON CONFLICT (email) DO NOTHING`,
      { nombre, email, passwordHash, rol },
    );
    const [fila] = await insertar(
      sequelize,
      transaction,
      'SELECT id FROM usuarios WHERE email = :email',
      {
        email,
      },
    );
    ids[clave] = fila.id;
  }
  return ids;
}

async function sembrarLeccion(sequelize, transaction, cursoId, orden, leccion) {
  const [{ id }] = await insertar(
    sequelize,
    transaction,
    `INSERT INTO lecciones (titulo, tipo, contenido, orden, nota_minima, curso_id)
     VALUES (:titulo, :tipo, :contenido, :orden, :notaMinima, :cursoId)
     RETURNING id`,
    {
      titulo: leccion.titulo,
      tipo: leccion.tipo,
      contenido: leccion.contenido ?? null,
      orden,
      notaMinima: leccion.notaMinima ?? null,
      cursoId,
    },
  );
  for (const { enunciado, opciones, indiceCorrecto } of leccion.preguntas ?? []) {
    await insertar(
      sequelize,
      transaction,
      `INSERT INTO preguntas (enunciado, opciones, indice_correcto, leccion_id)
       VALUES (:enunciado, CAST(:opciones AS jsonb), :indiceCorrecto, :leccionId)`,
      { enunciado, opciones: JSON.stringify(opciones), indiceCorrecto, leccionId: id },
    );
  }
  return id;
}

async function sembrarCursos(sequelize, transaction, usuarios) {
  const cursos = {};
  for (const curso of CURSOS) {
    const [{ id }] = await insertar(
      sequelize,
      transaction,
      `INSERT INTO cursos (titulo, descripcion, categoria, nivel, estado, instructor_id)
       VALUES (:titulo, :descripcion, :categoria, :nivel, :estado, :instructorId)
       RETURNING id`,
      { ...curso, instructorId: usuarios[curso.instructor] },
    );
    const lecciones = [];
    for (const [indice, leccion] of curso.lecciones.entries()) {
      lecciones.push(await sembrarLeccion(sequelize, transaction, id, indice + 1, leccion));
    }
    cursos[curso.clave] = { id, lecciones };
  }
  return cursos;
}

async function sembrarInscripciones(sequelize, transaction, usuarios, cursos) {
  for (const { estudiante, curso, progreso } of INSCRIPCIONES) {
    const { id: cursoId, lecciones } = cursos[curso];
    const completado = progreso.filter((p) => p.completada).length === lecciones.length;
    const [{ id }] = await insertar(
      sequelize,
      transaction,
      `INSERT INTO inscripciones (estudiante_id, curso_id, completado)
       VALUES (:estudianteId, :cursoId, :completado)
       RETURNING id`,
      { estudianteId: usuarios[estudiante], cursoId, completado },
    );
    for (const { orden, completada, intentos = 0, mejorNota = null } of progreso) {
      await insertar(
        sequelize,
        transaction,
        `INSERT INTO progresos (inscripcion_id, leccion_id, completada, intentos, mejor_nota)
         VALUES (:inscripcionId, :leccionId, :completada, :intentos, :mejorNota)`,
        { inscripcionId: id, leccionId: lecciones[orden - 1], completada, intentos, mejorNota },
      );
    }
  }
}

module.exports = {
  async up(queryInterface) {
    const { sequelize } = queryInterface;
    if (await hayCursos(sequelize)) {
      return;
    }

    await sequelize.transaction(async (transaction) => {
      const usuarios = await sembrarUsuarios(sequelize, transaction);
      const cursos = await sembrarCursos(sequelize, transaction, usuarios);
      await sembrarInscripciones(sequelize, transaction, usuarios, cursos);
    });
  },

  async down() {},
};
