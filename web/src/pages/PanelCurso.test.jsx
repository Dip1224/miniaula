// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BOTON_SECUNDARIO } from '../components/estilos.js';
import { pulsar } from '../pruebas/dom.js';
import { obtenerMiCurso } from '../services/cursosInstructor.js';
import { obtenerResumen } from '../services/panel.js';
import PanelCurso from './PanelCurso.jsx';

vi.mock('../services/cursosInstructor.js', () => ({ obtenerMiCurso: vi.fn() }));
vi.mock('../services/panel.js', () => ({ obtenerResumen: vi.fn() }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let raiz;
let contenedor;

const CURSO = { id: 7, titulo: 'Node desde cero', estado: 'publicado', lecciones: [] };

function resumenDe(cambios = {}) {
  return {
    cursoId: 7,
    inscritos: 6,
    completados: 1,
    progresoPromedio: 38,
    notaPromedio: 68,
    sinEmpezar: 2,
    leccionDondeSeDetienen: { id: 2, titulo: 'Primer cuestionario', orden: 2, estudiantes: 2 },
    cuestionarios: [
      { id: 2, titulo: 'Primer cuestionario', rendidos: 3, aprobados: 2, notaPromedio: 60 },
      { id: 4, titulo: 'Cuestionario final', rendidos: 1, aprobados: 1, notaPromedio: 90 },
    ],
    lecciones: [
      { id: 1, titulo: 'Qué es Node', orden: 1, estudiantes: 0 },
      { id: 2, titulo: 'Primer cuestionario', orden: 2, estudiantes: 2 },
      { id: 3, titulo: 'Módulos', orden: 3, estudiantes: 0 },
      { id: 4, titulo: 'Cuestionario final', orden: 4, estudiantes: 1 },
    ],
    ...cambios,
  };
}

const SIN_INSCRITOS = {
  inscritos: 0,
  completados: 0,
  progresoPromedio: null,
  notaPromedio: null,
  sinEmpezar: 0,
  leccionDondeSeDetienen: null,
  cuestionarios: [
    { id: 2, titulo: 'Primer cuestionario', rendidos: 0, aprobados: 0, notaPromedio: null },
  ],
  lecciones: [
    { id: 1, titulo: 'Qué es Node', orden: 1, estudiantes: 0 },
    { id: 2, titulo: 'Primer cuestionario', orden: 2, estudiantes: 0 },
  ],
};

function errorDeApi(status, code, message) {
  return { response: { status, data: { error: { code, message, details: null } } } };
}

function cargar(resumen = resumenDe()) {
  obtenerMiCurso.mockResolvedValue(CURSO);
  obtenerResumen.mockResolvedValue(resumen);
}

async function montar(ruta = '/instructor/cursos/7/panel') {
  const router = createMemoryRouter(
    [
      { path: '/instructor/cursos', element: <p>Mis cursos</p> },
      { path: '/instructor/cursos/:id', element: <p>Editor del curso</p> },
      { path: '/instructor/cursos/:id/panel', element: <PanelCurso /> },
    ],
    { initialEntries: [ruta] },
  );
  await act(async () => {
    raiz.render(<RouterProvider router={router} />);
  });
  return router;
}

function titulo() {
  return contenedor.querySelector('h1').textContent;
}

function boton(texto) {
  return [...contenedor.querySelectorAll('button')].find((b) => b.textContent === texto);
}

function enlace(texto) {
  return [...contenedor.querySelectorAll('a')].find((a) => a.textContent.includes(texto));
}

// Valor del indicador cuyo nombre (dt) es `nombre`.
function indicador(nombre) {
  const dt = [...contenedor.querySelectorAll('dt')].find((d) => d.textContent === nombre);
  return dt?.nextElementSibling.textContent;
}

function seccion(encabezado) {
  const h2 = [...contenedor.querySelectorAll('h2')].find((h) => h.textContent === encabezado);
  return h2?.closest('section');
}

function filasDeLecciones() {
  return [...seccion('Estudiantes detenidos por lección').querySelectorAll('li')];
}

function anchoDeBarra(fila) {
  return fila.querySelector('[style]').style.width;
}

function filasDeCuestionarios() {
  return [...seccion('Cuestionarios').querySelectorAll('tbody tr')].map((fila) =>
    [...fila.querySelectorAll('th, td')].map((celda) => celda.textContent),
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  contenedor = document.createElement('div');
  document.body.append(contenedor);
  raiz = createRoot(contenedor);
});

afterEach(() => {
  act(() => raiz.unmount());
  contenedor.remove();
});

describe('PanelCurso', () => {
  it('mientras carga muestra el aviso de carga', async () => {
    obtenerMiCurso.mockReturnValue(new Promise(() => {}));
    obtenerResumen.mockReturnValue(new Promise(() => {}));
    await montar();

    expect(contenedor.querySelector('[role="status"]').textContent).toContain('Cargando');
    expect(contenedor.querySelector('dl')).toBeNull();
  });

  it('pide el curso y su resumen con el id de la ruta, y deja volver al curso', async () => {
    cargar();
    await montar();

    expect(obtenerMiCurso).toHaveBeenCalledWith('7');
    expect(obtenerResumen).toHaveBeenCalledWith('7');
    expect(titulo()).toBe('Panel del curso');
    expect(contenedor.textContent).toContain('Node desde cero');
    expect(enlace('Volver al curso').getAttribute('href')).toBe('/instructor/cursos/7');
  });

  it('un error muestra el mensaje de la API y Reintentar vuelve a pedir', async () => {
    obtenerMiCurso.mockResolvedValue(CURSO);
    obtenerResumen.mockRejectedValueOnce(errorDeApi(500, 'ERROR_INTERNO', 'Algo falló'));
    obtenerResumen.mockResolvedValueOnce(resumenDe());
    await montar();

    expect(contenedor.querySelector('[role="alert"]').textContent).toContain('Algo falló');

    await pulsar(boton('Reintentar'));

    expect(obtenerResumen).toHaveBeenCalledTimes(2);
    expect(contenedor.querySelector('[role="alert"]')).toBeNull();
    expect(indicador('Inscritos')).toBe('6');
  });

  it('muestra los indicadores del curso', async () => {
    cargar();
    await montar();

    expect(indicador('Inscritos')).toBe('6');
    expect(indicador('Completaron')).toBe('1');
    expect(indicador('Progreso promedio')).toBe('38 %');
    expect(indicador('Nota promedio')).toBe('68');
    expect(indicador('Sin empezar')).toBe('2');
  });

  it('sin inscritos los promedios salen como "—" y no como 0', async () => {
    cargar(resumenDe(SIN_INSCRITOS));
    await montar();

    expect(indicador('Inscritos')).toBe('0');
    expect(indicador('Completaron')).toBe('0');
    expect(indicador('Sin empezar')).toBe('0');
    expect(indicador('Progreso promedio')).toBe('—');
    expect(indicador('Nota promedio')).toBe('—');
    expect(seccion('Dónde se detienen').textContent).toContain('Sin inscritos todavía.');
    expect(contenedor.textContent).not.toContain('Ningún estudiante está detenido');
  });

  it('con inscritos y nadie detenido lo dice una sola vez', async () => {
    cargar(
      resumenDe({
        leccionDondeSeDetienen: null,
        lecciones: [{ id: 1, titulo: 'Qué es Node', orden: 1, estudiantes: 0 }],
      }),
    );
    await montar();

    const veces = contenedor.textContent.split('Ningún estudiante está detenido').length - 1;
    expect(veces).toBe(1);
    expect(contenedor.textContent).not.toContain('Sin inscritos');
  });

  it('con inscritos pero sin nadie que haya rendido, la nota promedio es "—"', async () => {
    cargar(resumenDe({ notaPromedio: null, progresoPromedio: 0 }));
    await montar();

    expect(indicador('Nota promedio')).toBe('—');
    expect(indicador('Progreso promedio')).toBe('0 %');
  });

  it('dice en qué lección se detienen más estudiantes y cuántos', async () => {
    cargar();
    await montar();

    const texto = seccion('Dónde se detienen').textContent;
    expect(texto).toContain('Lección 2: Primer cuestionario');
    expect(texto).toContain('2 estudiantes');
  });

  it('con un solo estudiante detenido usa el singular', async () => {
    cargar(
      resumenDe({
        leccionDondeSeDetienen: { id: 4, titulo: 'Cuestionario final', orden: 4, estudiantes: 1 },
      }),
    );
    await montar();

    const texto = seccion('Dónde se detienen').textContent;
    expect(texto).toContain('Lección 4: Cuestionario final');
    expect(texto).toContain('1 estudiante');
    expect(texto).not.toContain('1 estudiantes');
  });

  describe('gráfico por lección', () => {
    it('una fila por lección, en orden, con título y cantidad visibles', async () => {
      cargar();
      await montar();

      const filas = filasDeLecciones();
      expect(filas).toHaveLength(4);
      expect(filas[0].textContent).toContain('1. Qué es Node');
      expect(filas[0].textContent).toContain('0 estudiantes');
      expect(filas[1].textContent).toContain('2. Primer cuestionario');
      expect(filas[1].textContent).toContain('2 estudiantes');
      expect(filas[3].textContent).toContain('4. Cuestionario final');
      expect(filas[3].textContent).toContain('1 estudiante');
    });

    it('el ancho de cada barra es proporcional al máximo', async () => {
      cargar(
        resumenDe({
          lecciones: [
            { id: 1, titulo: 'A', orden: 1, estudiantes: 1 },
            { id: 2, titulo: 'B', orden: 2, estudiantes: 4 },
            { id: 3, titulo: 'C', orden: 3, estudiantes: 0 },
            { id: 4, titulo: 'D', orden: 4, estudiantes: 2 },
          ],
        }),
      );
      await montar();

      expect(filasDeLecciones().map(anchoDeBarra)).toEqual(['25%', '100%', '0%', '50%']);
    });

    it('con todas en 0, las barras quedan vacías', async () => {
      cargar(resumenDe(SIN_INSCRITOS));
      await montar();

      const filas = filasDeLecciones();
      expect(filas).toHaveLength(2);
      expect(filas.map(anchoDeBarra)).toEqual(['0%', '0%']);
    });

    it('un curso sin lecciones lo dice en vez de dibujar barras', async () => {
      cargar(resumenDe({ ...SIN_INSCRITOS, lecciones: [], cuestionarios: [] }));
      await montar();

      expect(filasDeLecciones()).toHaveLength(0);
      expect(seccion('Estudiantes detenidos por lección').textContent).toContain(
        'El curso todavía no tiene lecciones',
      );
    });
  });

  describe('cuestionarios', () => {
    it('una fila por cuestionario con rendidos, aprobados y nota promedio', async () => {
      cargar(
        resumenDe({
          cuestionarios: [
            { id: 2, titulo: 'Primer cuestionario', rendidos: 3, aprobados: 2, notaPromedio: 60 },
            { id: 4, titulo: 'Cuestionario final', rendidos: 0, aprobados: 0, notaPromedio: null },
          ],
        }),
      );
      await montar();

      expect(filasDeCuestionarios()).toEqual([
        ['Primer cuestionario', '3', '2', '60'],
        ['Cuestionario final', '0', '0', '—'],
      ]);
      // Un título sin espacios se parte en vez de dejar la tabla con scroll.
      expect(seccion('Cuestionarios').querySelector('tbody th').className).toContain(
        'wrap-anywhere',
      );
    });

    it('sin cuestionarios muestra un texto claro', async () => {
      cargar(resumenDe({ cuestionarios: [] }));
      await montar();

      const cuestionarios = seccion('Cuestionarios');
      expect(cuestionarios.querySelector('table')).toBeNull();
      expect(cuestionarios.textContent).toContain('El curso no tiene cuestionarios');
    });
  });

  it('403 (curso de otro instructor): mensaje claro, vuelta a mis cursos y sin Reintentar', async () => {
    obtenerMiCurso.mockRejectedValue(errorDeApi(403, 'SIN_PERMISO', 'No tienes permiso'));
    obtenerResumen.mockRejectedValue(errorDeApi(403, 'SIN_PERMISO', 'No tienes permiso'));
    await montar();

    expect(titulo()).toBe('Sin permiso');
    expect(contenedor.textContent).toContain('otro instructor: no puedes ver su panel.');
    expect(enlace('Ir a mis cursos').getAttribute('href')).toBe('/instructor/cursos');
    expect(enlace('Ir a mis cursos').className).toBe(BOTON_SECUNDARIO);
    expect(boton('Reintentar')).toBeUndefined();
    expect(contenedor.querySelector('dl')).toBeNull();
  });

  it('404: "curso no encontrado" con vuelta a mis cursos y sin Reintentar', async () => {
    obtenerMiCurso.mockRejectedValue(errorDeApi(404, 'NO_ENCONTRADO', 'Curso no encontrado'));
    obtenerResumen.mockRejectedValue(errorDeApi(404, 'NO_ENCONTRADO', 'Curso no encontrado'));
    await montar();

    expect(titulo()).toBe('Curso no encontrado');
    expect(enlace('Ir a mis cursos').getAttribute('href')).toBe('/instructor/cursos');
    expect(enlace('Ir a mis cursos').className).toBe(BOTON_SECUNDARIO);
    expect(boton('Reintentar')).toBeUndefined();
  });

  it('un id inválido muestra "no encontrada" sin llamar a la API', async () => {
    await montar('/instructor/cursos/abc/panel');

    expect(titulo()).toBe('Página no encontrada');
    expect(obtenerMiCurso).not.toHaveBeenCalled();
    expect(obtenerResumen).not.toHaveBeenCalled();
  });
});
