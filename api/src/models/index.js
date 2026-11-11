import { definirCurso } from './curso.js';
import { definirInscripcion } from './inscripcion.js';
import { definirLeccion } from './leccion.js';
import { definirPregunta } from './pregunta.js';
import { definirProgreso } from './progreso.js';
import { definirUsuario } from './usuario.js';

function asociar({ Usuario, Curso, Leccion, Pregunta, Inscripcion, Progreso }) {
  Usuario.hasMany(Curso, { as: 'cursos', foreignKey: 'instructorId' });
  Curso.belongsTo(Usuario, { as: 'instructor', foreignKey: 'instructorId' });

  Curso.hasMany(Leccion, { as: 'lecciones', foreignKey: 'cursoId' });
  Leccion.belongsTo(Curso, { as: 'curso', foreignKey: 'cursoId' });

  Leccion.hasMany(Pregunta, { as: 'preguntas', foreignKey: 'leccionId' });
  Pregunta.belongsTo(Leccion, { as: 'leccion', foreignKey: 'leccionId' });

  Usuario.hasMany(Inscripcion, { as: 'inscripciones', foreignKey: 'estudianteId' });
  Inscripcion.belongsTo(Usuario, { as: 'estudiante', foreignKey: 'estudianteId' });

  Curso.hasMany(Inscripcion, { as: 'inscripciones', foreignKey: 'cursoId' });
  Inscripcion.belongsTo(Curso, { as: 'curso', foreignKey: 'cursoId' });

  Inscripcion.hasMany(Progreso, { as: 'progresos', foreignKey: 'inscripcionId' });
  Progreso.belongsTo(Inscripcion, { as: 'inscripcion', foreignKey: 'inscripcionId' });

  Leccion.hasMany(Progreso, { as: 'progresos', foreignKey: 'leccionId' });
  Progreso.belongsTo(Leccion, { as: 'leccion', foreignKey: 'leccionId' });
}

export function definirModelos(sequelize) {
  const modelos = {
    Usuario: definirUsuario(sequelize),
    Curso: definirCurso(sequelize),
    Leccion: definirLeccion(sequelize),
    Pregunta: definirPregunta(sequelize),
    Inscripcion: definirInscripcion(sequelize),
    Progreso: definirProgreso(sequelize),
  };
  asociar(modelos);
  return modelos;
}
