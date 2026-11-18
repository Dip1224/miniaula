function aIso(fecha) {
  return fecha instanceof Date ? fecha.toISOString() : fecha;
}

function plano(instancia) {
  return instancia.get?.({ plain: true }) ?? instancia;
}

function entero(valor, campo) {
  const numero = Number(valor);
  if (
    valor === null ||
    valor === undefined ||
    valor === '' ||
    !Number.isInteger(numero) ||
    numero < 0
  ) {
    throw new Error(`${campo} tiene que llegar calculado como entero no negativo; llegó ${valor}`);
  }
  return numero;
}

// Para los promedios: null es una respuesta válida ("nadie rindió"), pero un campo ausente es un error de cálculo.
function enteroONulo(valor, campo) {
  return valor === null ? null : entero(valor, campo);
}

function booleano(valor, campo) {
  if (typeof valor !== 'boolean') {
    throw new Error(`${campo} tiene que llegar calculado como booleano; llegó ${valor}`);
  }
  return valor;
}

export function serializarUsuario(usuario) {
  const { id, nombre, email, rol, creadoEn } = plano(usuario);
  return { id, nombre, email, rol, creadoEn: aIso(creadoEn) };
}

export function serializarCurso(curso) {
  const { id, titulo, descripcion, categoria, nivel, estado, creadoEn } = plano(curso);
  return { id, titulo, descripcion, categoria, nivel, estado, creadoEn: aIso(creadoEn) };
}

export function serializarCursoCatalogo(curso) {
  return {
    ...serializarCurso(curso),
    totalLecciones: entero(plano(curso).totalLecciones, 'totalLecciones'),
  };
}

export function serializarInscripcion(inscripcion) {
  const { id, cursoId, fechaInscripcion, completado } = plano(inscripcion);
  return { id, cursoId, fechaInscripcion: aIso(fechaInscripcion), completado };
}

function porcentaje(valor) {
  const numero = entero(valor, 'porcentaje');
  if (numero > 100) {
    throw new Error(`porcentaje tiene que estar entre 0 y 100; llegó ${valor}`);
  }
  return numero;
}

export function serializarInscripcionDelEstudiante(inscripcion, avance) {
  const { id, fechaInscripcion, curso } = plano(inscripcion);
  const { id: cursoId, titulo, categoria, nivel, estado } = plano(curso);
  return {
    id,
    fechaInscripcion: aIso(fechaInscripcion),
    completado: booleano(avance.completado, 'completado'),
    porcentaje: porcentaje(avance.porcentaje),
    curso: {
      id: cursoId,
      titulo,
      categoria,
      nivel,
      estado,
      totalLecciones: entero(avance.totalLecciones, 'totalLecciones'),
    },
  };
}

export function serializarLeccionTemario(leccion) {
  const { id, titulo, tipo, orden } = plano(leccion);
  return { id, titulo, tipo, orden };
}

export function serializarCursoDetalle(curso, lecciones) {
  return {
    ...serializarCursoCatalogo(curso),
    lecciones: lecciones.map(serializarLeccionTemario),
  };
}

export function serializarCursoInstructor(curso) {
  const { totalLecciones, totalInscritos } = plano(curso);
  return {
    ...serializarCurso(curso),
    totalLecciones: entero(totalLecciones, 'totalLecciones'),
    totalInscritos: entero(totalInscritos, 'totalInscritos'),
  };
}

export function serializarLeccion(leccion) {
  const { id, titulo, tipo, orden, contenido, videoUrl, notaMinima } = plano(leccion);
  return { id, titulo, tipo, orden, contenido, videoUrl, notaMinima };
}

export function serializarPregunta(pregunta) {
  const { id, enunciado, opciones } = plano(pregunta);
  return { id, enunciado, opciones };
}

// Lección para el estudiante inscrito: el contenido, o las preguntas sin la respuesta correcta y sus intentos.
export function serializarLeccionEstudiante(leccion, { completada, preguntas, intentos }) {
  const { id, cursoId, titulo, tipo, orden, contenido, videoUrl, notaMinima } = plano(leccion);
  const base = { id, cursoId, titulo, tipo, orden };
  if (tipo === 'contenido') {
    return { ...base, contenido, videoUrl, completada: booleano(completada, 'completada') };
  }
  return {
    ...base,
    notaMinima,
    preguntas: preguntas.map(serializarPregunta),
    intentos: entero(intentos.intentos, 'intentos'),
    intentosRestantes: entero(intentos.intentosRestantes, 'intentosRestantes'),
    mejorNota: intentos.mejorNota,
    aprobado: booleano(intentos.aprobado, 'aprobado'),
  };
}

// Resultado de un intento: la nota y el estado de los intentos, sin respuestas correctas ni detalle por pregunta.
export function serializarResultadoIntento(resultado) {
  return {
    nota: entero(resultado.nota, 'nota'),
    aprobadoEnEsteIntento: booleano(resultado.aprobadoEnEsteIntento, 'aprobadoEnEsteIntento'),
    aprobado: booleano(resultado.aprobado, 'aprobado'),
    notaMinima: entero(resultado.notaMinima, 'notaMinima'),
    intento: entero(resultado.intento, 'intento'),
    intentosRestantes: entero(resultado.intentosRestantes, 'intentosRestantes'),
    mejorNota: entero(resultado.mejorNota, 'mejorNota'),
    cursoCompletado: booleano(resultado.cursoCompletado, 'cursoCompletado'),
  };
}

export function serializarProgresoCurso(curso, { porcentaje, completado, lecciones }) {
  const { id, titulo, estado } = plano(curso);
  return {
    cursoId: id,
    titulo,
    estado,
    porcentaje: entero(porcentaje, 'porcentaje'),
    completado: booleano(completado, 'completado'),
    lecciones: lecciones.map((leccion) => ({
      id: leccion.id,
      titulo: leccion.titulo,
      tipo: leccion.tipo,
      orden: leccion.orden,
      estado: leccion.estado,
      intentos: leccion.intentos,
      mejorNota: leccion.mejorNota,
    })),
  };
}

function serializarLeccionResumen({ id, titulo, orden, estudiantes }) {
  return { id, titulo, orden, estudiantes: entero(estudiantes, 'estudiantes') };
}

export function serializarResumenPanel(resumen) {
  const { cursoId, leccionDondeSeDetienen, cuestionarios, lecciones } = resumen;
  if (leccionDondeSeDetienen === undefined) {
    throw new Error('leccionDondeSeDetienen tiene que llegar calculada (objeto o null)');
  }
  return {
    cursoId,
    inscritos: entero(resumen.inscritos, 'inscritos'),
    completados: entero(resumen.completados, 'completados'),
    progresoPromedio: enteroONulo(resumen.progresoPromedio, 'progresoPromedio'),
    notaPromedio: enteroONulo(resumen.notaPromedio, 'notaPromedio'),
    sinEmpezar: entero(resumen.sinEmpezar, 'sinEmpezar'),
    leccionDondeSeDetienen:
      leccionDondeSeDetienen && serializarLeccionResumen(leccionDondeSeDetienen),
    cuestionarios: cuestionarios.map(({ id, titulo, rendidos, aprobados, notaPromedio }) => ({
      id,
      titulo,
      rendidos: entero(rendidos, 'rendidos'),
      aprobados: entero(aprobados, 'aprobados'),
      notaPromedio: enteroONulo(notaPromedio, 'notaPromedio'),
    })),
    lecciones: lecciones.map(serializarLeccionResumen),
  };
}

export function serializarLeccionInstructor(leccion) {
  const { totalPreguntas, rendida } = plano(leccion);
  return {
    ...serializarLeccion(leccion),
    totalPreguntas: entero(totalPreguntas, 'totalPreguntas'),
    rendida: booleano(rendida, 'rendida'),
  };
}
