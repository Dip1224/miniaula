import { estadoDeLecciones, primeraDisponible } from '../../utils/acceso.js';
import { serializarResumenPanel } from '../../utils/serializadores.js';
import { crearRepositorioProgreso } from '../progreso/progreso.repository.js';
import { crearRepositorioPanel } from './panel.repository.js';

function promedio(valores) {
  if (valores.length === 0) {
    return null;
  }
  return Math.round(valores.reduce((suma, valor) => suma + valor, 0) / valores.length);
}

// Gana la lección con más estudiantes detenidos; en empate, la de menor orden (las lecciones llegan ordenadas).
function laDeMasEstudiantes(lecciones) {
  let ganadora = null;
  for (const leccion of lecciones) {
    if (leccion.estudiantes > (ganadora?.estudiantes ?? 0)) {
      ganadora = leccion;
    }
  }
  return ganadora;
}

function resumenDeCuestionario(cuestionario, progresos) {
  const rendidos = progresos.filter((p) => p.leccionId === cuestionario.id && p.intentos > 0);
  return {
    id: cuestionario.id,
    titulo: cuestionario.titulo,
    rendidos: rendidos.length,
    aprobados: rendidos.filter((p) => p.completada).length,
    notaPromedio: promedio(rendidos.map((p) => p.mejorNota)),
  };
}

// Panel del instructor (RF-16, plan §4.2). Todo se calcula en memoria sobre tres consultas por lotes, así la cantidad
// de consultas no depende de inscritos ni de lecciones.
function calcularResumen(cursoId, lecciones, progresosPorInscripcion) {
  const detenidosPorLeccion = new Map(lecciones.map((l) => [l.id, 0]));
  const porcentajes = [];
  let completados = 0;
  let sinEmpezar = 0;

  for (const progresos of progresosPorInscripcion) {
    const estado = estadoDeLecciones(lecciones, progresos);
    porcentajes.push(estado.porcentaje);
    if (estado.completado) {
      completados += 1;
    } else if (progresos.length === 0) {
      sinEmpezar += 1;
    } else {
      const donde = primeraDisponible(estado);
      detenidosPorLeccion.set(donde, detenidosPorLeccion.get(donde) + 1);
    }
  }

  const resumenLecciones = lecciones.map(({ id, titulo, orden }) => ({
    id,
    titulo,
    orden,
    estudiantes: detenidosPorLeccion.get(id),
  }));
  const todos = progresosPorInscripcion.flat();

  return {
    cursoId,
    inscritos: progresosPorInscripcion.length,
    completados,
    progresoPromedio: promedio(porcentajes),
    notaPromedio: promedio(todos.filter((p) => p.intentos > 0).map((p) => p.mejorNota)),
    sinEmpezar,
    leccionDondeSeDetienen: laDeMasEstudiantes(resumenLecciones),
    cuestionarios: lecciones
      .filter((l) => l.tipo === 'cuestionario')
      .map((cuestionario) => resumenDeCuestionario(cuestionario, todos)),
    lecciones: resumenLecciones,
  };
}

export function crearServicioPanel(modelos) {
  const panel = crearRepositorioPanel(modelos);
  const progreso = crearRepositorioProgreso(modelos);

  return {
    async resumen(cursoId) {
      const inscripciones = await panel.idsDeInscripciones(cursoId);
      const lecciones = (await progreso.leccionesDeCursos([cursoId])).get(cursoId);
      const progresos =
        inscripciones.length === 0
          ? new Map()
          : await progreso.progresosDeInscripciones(inscripciones);
      return serializarResumenPanel(
        calcularResumen(
          cursoId,
          lecciones,
          inscripciones.map((id) => progresos.get(id)),
        ),
      );
    },
  };
}
