let contador = 0;

export async function crearCurso(modelos, instructor, datos = {}) {
  contador += 1;
  return modelos.Curso.create({
    titulo: `Curso ${contador}`,
    categoria: 'programacion',
    nivel: 'basico',
    instructorId: instructor.id,
    ...datos,
  });
}

export async function crearLeccion(modelos, curso, datos = {}) {
  const tipo = datos.tipo ?? 'contenido';
  return modelos.Leccion.create({
    titulo: `Lección ${datos.orden ?? 1}`,
    tipo,
    contenido: tipo === 'contenido' ? 'Texto de la lección' : null,
    notaMinima: tipo === 'cuestionario' ? 60 : null,
    orden: 1,
    cursoId: curso.id,
    ...datos,
  });
}

export async function crearPregunta(modelos, leccion) {
  return modelos.Pregunta.create({
    enunciado: '¿Cuánto es 1 + 1?',
    opciones: ['1', '2'],
    indiceCorrecto: 1,
    leccionId: leccion.id,
  });
}

export async function inscribir(modelos, estudiante, curso) {
  return modelos.Inscripcion.create({ estudianteId: estudiante.id, cursoId: curso.id });
}
