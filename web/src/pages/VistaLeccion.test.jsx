// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { esperar, pulsar } from '../pruebas/dom.js';
import {
  completarLeccion,
  obtenerLeccion,
  obtenerProgreso,
  rendirCuestionario,
} from '../services/aprendizaje.js';
import VistaLeccion from './VistaLeccion.jsx';

vi.mock('../services/aprendizaje.js', () => ({
  obtenerLeccion: vi.fn(),
  obtenerProgreso: vi.fn(),
  completarLeccion: vi.fn(),
  rendirCuestionario: vi.fn(),
}));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let raiz;
let contenedor;

function progresoDePrueba(estados = ['completada', 'disponible', 'bloqueada'], cambios = {}) {
  const base = [
    { id: 31, titulo: 'Introducción', tipo: 'contenido', orden: 1 },
    { id: 32, titulo: 'Componentes', tipo: 'contenido', orden: 2 },
    { id: 33, titulo: 'Repaso', tipo: 'cuestionario', orden: 3 },
  ];
  return {
    cursoId: 7,
    titulo: 'React desde cero',
    estado: 'publicado',
    porcentaje: 33,
    completado: false,
    lecciones: base.map((leccion, i) => ({
      ...leccion,
      estado: estados[i],
      intentos: leccion.tipo === 'cuestionario' ? 0 : null,
      mejorNota: null,
    })),
    ...cambios,
  };
}

function contenidoDePrueba(cambios = {}) {
  return {
    id: 32,
    cursoId: 7,
    titulo: 'Componentes',
    tipo: 'contenido',
    orden: 2,
    contenido: 'Línea uno\nLínea dos',
    videoUrl: null,
    completada: false,
    ...cambios,
  };
}

function cuestionarioDePrueba(cambios = {}) {
  return {
    id: 33,
    cursoId: 7,
    titulo: 'Repaso',
    tipo: 'cuestionario',
    orden: 3,
    notaMinima: 70,
    preguntas: [{ id: 4, enunciado: '¿Qué es JSX?', opciones: ['Una sintaxis', 'Un servidor'] }],
    intentos: 1,
    intentosRestantes: 2,
    mejorNota: null,
    aprobado: false,
    ...cambios,
  };
}

function falla(status, code, message) {
  return { response: { status, data: { error: { code, message, details: null } } } };
}

function diferida() {
  const control = {};
  control.promesa = new Promise((resolver, rechazar) => {
    control.resolver = resolver;
    control.rechazar = rechazar;
  });
  return control;
}

async function montar(ruta = '/cursos/7/lecciones/32') {
  const router = createMemoryRouter(
    [
      { path: '/cursos/:cursoId/lecciones/:id', element: <VistaLeccion /> },
      { path: '/cursos/:id', element: <p>Detalle del curso</p> },
    ],
    { initialEntries: [ruta] },
  );
  await act(async () => {
    raiz.render(<RouterProvider router={router} />);
  });
  return router;
}

const boton = (texto) =>
  [...contenedor.querySelectorAll('button')].find((b) => b.textContent === texto);
const enlaces = () => [...contenedor.querySelectorAll('a')];
const leccion = () => contenedor.querySelector('article');
const itemsTemario = () => [...contenedor.querySelectorAll('nav ol > li')];
const alerta = () => contenedor.querySelector('[role="alert"]')?.textContent ?? null;
const textos = (selector) => [...contenedor.querySelectorAll(selector)].map((e) => e.textContent);
const titulos = () => textos('h1');
const cargas = () => textos('[role="status"]');
const alertas = () => textos('[role="alert"]');
const siguiente = () =>
  [...(leccion()?.querySelectorAll('a') ?? [])].find((a) =>
    a.textContent.startsWith('Siguiente lección'),
  );
function datosDe(dl) {
  const terminos = [...dl.querySelectorAll('dt')].map((dt) => dt.textContent);
  const valores = [...dl.querySelectorAll('dd')].map((dd) => dd.textContent);
  return Object.fromEntries(terminos.map((termino, i) => [termino, valores[i]]));
}

beforeEach(() => {
  vi.resetAllMocks();
  obtenerProgreso.mockResolvedValue(progresoDePrueba());
  obtenerLeccion.mockResolvedValue(contenidoDePrueba());
  contenedor = document.createElement('div');
  document.body.append(contenedor);
  raiz = createRoot(contenedor);
});

afterEach(() => {
  act(() => raiz.unmount());
  contenedor.remove();
});

describe('Vista de lección', () => {
  it('mientras carga muestra el título y un solo aviso de carga', async () => {
    obtenerLeccion.mockReturnValue(new Promise(() => {}));
    obtenerProgreso.mockReturnValue(new Promise(() => {}));
    await montar();

    expect(titulos()).toEqual(['Lección']);
    expect(cargas()).toEqual(['Cargando…']);
    expect(leccion()).toBeNull();
  });

  it('pide el progreso del curso y la lección de la ruta', async () => {
    await montar();

    expect(obtenerProgreso).toHaveBeenCalledWith('7');
    expect(obtenerLeccion).toHaveBeenCalledWith('32');
  });

  it('un id inválido muestra "no encontrado" sin llamar a la API', async () => {
    await montar('/cursos/7/lecciones/abc');
    expect(contenedor.querySelector('h1').textContent).toBe('Página no encontrada');

    act(() => raiz.unmount());
    raiz = createRoot(contenedor);
    await montar('/cursos/0/lecciones/32');
    expect(contenedor.querySelector('h1').textContent).toBe('Página no encontrada');

    expect(obtenerLeccion).not.toHaveBeenCalled();
    expect(obtenerProgreso).not.toHaveBeenCalled();
  });

  describe('temario', () => {
    it('muestra el avance y las lecciones con sus tres estados', async () => {
      await montar();

      expect(contenedor.querySelector('[role="progressbar"]').getAttribute('aria-valuenow')).toBe(
        '33',
      );
      expect(contenedor.querySelector('nav').textContent).toContain('33 %');

      const [completada, disponible, bloqueada] = itemsTemario();
      expect(completada.textContent).toContain('Introducción');
      expect(completada.textContent).toContain('Completada');
      expect(completada.querySelector('a').getAttribute('href')).toBe('/cursos/7/lecciones/31');

      expect(disponible.textContent).toContain('Componentes');
      expect(disponible.textContent).toContain('Disponible');
      expect(disponible.querySelector('a').getAttribute('href')).toBe('/cursos/7/lecciones/32');

      expect(bloqueada.textContent).toContain('Repaso');
      expect(bloqueada.textContent).toContain('Bloqueada');
      expect(bloqueada.querySelector('a')).toBeNull();
      expect(bloqueada.querySelector('svg')).not.toBeNull();
    });

    it('resalta la lección actual', async () => {
      await montar();

      const actual = contenedor.querySelectorAll('nav [aria-current="page"]');
      expect(actual).toHaveLength(1);
      expect(actual[0].textContent).toContain('Componentes');
    });
  });

  describe('lección de contenido', () => {
    it('muestra el título y el contenido respetando los saltos de línea, sin video', async () => {
      await montar();

      expect(contenedor.querySelector('h1').textContent).toBe('Componentes');
      const texto = [...leccion().querySelectorAll('p')].find((p) =>
        p.textContent.includes('Línea uno'),
      );
      expect(texto.textContent).toBe('Línea uno\nLínea dos');
      expect(texto.className).toContain('whitespace-pre-line');
      expect(leccion().querySelector('a[target="_blank"]')).toBeNull();
      expect(boton('Marcar como completada')).toBeDefined();
    });

    it('el video se abre como enlace externo seguro', async () => {
      obtenerLeccion.mockResolvedValue(contenidoDePrueba({ videoUrl: 'https://video.test/v1' }));
      await montar();

      const video = leccion().querySelector('a[target="_blank"]');
      expect(video.getAttribute('href')).toBe('https://video.test/v1');
      expect(video.getAttribute('rel')).toBe('noopener noreferrer');
    });

    it('una lección ya completada dice "Completada", sin botón, y ofrece la siguiente', async () => {
      obtenerLeccion.mockResolvedValue(
        contenidoDePrueba({ id: 31, titulo: 'Introducción', orden: 1, completada: true }),
      );
      await montar('/cursos/7/lecciones/31');

      expect(boton('Marcar como completada')).toBeUndefined();
      expect(leccion().textContent).toContain('Completada');
      expect(siguiente().getAttribute('href')).toBe('/cursos/7/lecciones/32');
    });
  });

  describe('marcar como completada', () => {
    it('deshabilita el botón mientras envía, hace una sola petición y al terminar recarga', async () => {
      const envio = diferida();
      completarLeccion.mockReturnValue(envio.promesa);
      await montar();
      expect(siguiente()).toBeUndefined();

      const marcar = boton('Marcar como completada');
      await act(async () => {
        marcar.click();
        marcar.click();
      });
      expect(boton('Marcando…').disabled).toBe(true);
      await pulsar(boton('Marcando…'));
      expect(completarLeccion).toHaveBeenCalledTimes(1);
      expect(completarLeccion).toHaveBeenCalledWith(32);

      obtenerLeccion.mockResolvedValue(contenidoDePrueba({ completada: true }));
      obtenerProgreso.mockResolvedValue(
        progresoDePrueba(['completada', 'completada', 'disponible'], { porcentaje: 67 }),
      );
      await act(async () =>
        envio.resolver({ leccionId: 32, completada: true, porcentaje: 67, cursoCompletado: false }),
      );
      await esperar();

      expect(obtenerLeccion).toHaveBeenCalledTimes(2);
      expect(obtenerProgreso).toHaveBeenCalledTimes(2);
      expect(boton('Marcar como completada')).toBeUndefined();
      expect(leccion().textContent).toContain('Completada');
      expect(siguiente().getAttribute('href')).toBe('/cursos/7/lecciones/33');
      expect(siguiente().textContent).toContain('Repaso');
      expect(siguiente().className).toContain('wrap-anywhere');
      expect(contenedor.querySelector('[role="progressbar"]').getAttribute('aria-valuenow')).toBe(
        '67',
      );
      expect(leccion().textContent).not.toContain('Terminaste el curso');
    });

    it('si con eso termina el curso, lo dice', async () => {
      completarLeccion.mockResolvedValue({
        leccionId: 32,
        completada: true,
        porcentaje: 100,
        cursoCompletado: true,
      });
      await montar();
      obtenerLeccion.mockResolvedValue(contenidoDePrueba({ completada: true }));

      await pulsar(boton('Marcar como completada'));

      expect(leccion().textContent).toContain('Terminaste el curso');
    });

    it('un error al completar se muestra en la vista y deja volver a intentar', async () => {
      completarLeccion.mockRejectedValue(
        falla(403, 'LECCION_BLOQUEADA', 'Completa «Introducción» para abrir esta lección'),
      );
      await montar();

      await pulsar(boton('Marcar como completada'));

      expect(leccion().querySelector('[role="alert"]').textContent).toContain(
        'Completa «Introducción» para abrir esta lección',
      );
      expect(boton('Marcar como completada').disabled).toBe(false);
    });
  });

  describe('lección de cuestionario', () => {
    it('muestra la cabecera con nota mínima, intentos, mejor nota y estado', async () => {
      obtenerLeccion.mockResolvedValue(cuestionarioDePrueba());
      obtenerProgreso.mockResolvedValue(
        progresoDePrueba(['completada', 'completada', 'disponible']),
      );
      await montar('/cursos/7/lecciones/33');

      expect(contenedor.querySelector('h1').textContent).toBe('Repaso');
      expect(datosDe(leccion().querySelector('dl'))).toEqual({
        'Nota mínima': '70',
        'Intentos usados': '1',
        'Intentos restantes': '2',
        'Mejor nota': '—',
        Estado: 'No aprobado',
      });
      expect(boton('Marcar como completada')).toBeUndefined();
    });

    it('aprobado muestra la mejor nota', async () => {
      obtenerLeccion.mockResolvedValue(cuestionarioDePrueba({ mejorNota: 85, aprobado: true }));
      await montar('/cursos/7/lecciones/33');

      const datos = datosDe(leccion().querySelector('dl'));
      expect(datos['Mejor nota']).toBe('85');
      expect(datos.Estado).toBe('Aprobado');
    });
  });

  describe('rendir el cuestionario', () => {
    const resultadoAprobado = {
      nota: 100,
      aprobadoEnEsteIntento: true,
      aprobado: true,
      notaMinima: 70,
      intento: 2,
      intentosRestantes: 1,
      mejorNota: 100,
      cursoCompletado: false,
    };
    const conCierre = (estados) => {
      const progreso = progresoDePrueba(estados.slice(0, 3));
      progreso.lecciones.push({
        id: 34,
        titulo: 'Cierre',
        tipo: 'contenido',
        orden: 4,
        estado: estados[3],
        intentos: null,
        mejorNota: null,
      });
      return progreso;
    };
    const opcion = (texto) =>
      [...leccion().querySelectorAll('label')]
        .find((l) => l.textContent === texto)
        .querySelector('input');

    beforeEach(() => {
      obtenerLeccion.mockResolvedValueOnce(cuestionarioDePrueba()).mockResolvedValue(
        cuestionarioDePrueba({
          intentos: 2,
          intentosRestantes: 1,
          mejorNota: 100,
          aprobado: true,
        }),
      );
      obtenerProgreso
        .mockResolvedValueOnce(conCierre(['completada', 'completada', 'disponible', 'bloqueada']))
        .mockResolvedValue(conCierre(['completada', 'completada', 'completada', 'disponible']));
    });

    it('muestra las preguntas sin "Marcar como completada"', async () => {
      await montar('/cursos/7/lecciones/33');

      expect(leccion().querySelector('fieldset legend').textContent).toContain('¿Qué es JSX?');
      expect(boton('Enviar respuestas')).toBeDefined();
      expect(boton('Marcar como completada')).toBeUndefined();
    });

    it('envía las respuestas de esta lección, muestra el resultado y lo mantiene al recargar', async () => {
      rendirCuestionario.mockResolvedValue(resultadoAprobado);
      await montar('/cursos/7/lecciones/33');

      await pulsar(opcion('Una sintaxis'));
      await pulsar(boton('Enviar respuestas'));
      await esperar();

      expect(rendirCuestionario).toHaveBeenCalledTimes(1);
      expect(rendirCuestionario).toHaveBeenCalledWith(33, [{ preguntaId: 4, indice: 0 }]);
      expect(obtenerLeccion).toHaveBeenCalledTimes(2);
      expect(obtenerProgreso).toHaveBeenCalledTimes(2);
      expect(leccion().querySelector('[role="status"]').textContent).toContain(
        '¡Aprobaste el cuestionario! Sacaste 100.',
      );
      expect(datosDe(leccion().querySelector('dl')).Estado).toBe('Aprobado');
    });

    it('al aprobar, el temario se actualiza y ofrece la siguiente lección', async () => {
      rendirCuestionario.mockResolvedValue(resultadoAprobado);
      await montar('/cursos/7/lecciones/33');
      expect(siguiente()).toBeUndefined();

      await pulsar(opcion('Una sintaxis'));
      await pulsar(boton('Enviar respuestas'));
      await esperar();

      expect(siguiente().getAttribute('href')).toBe('/cursos/7/lecciones/34');
      expect(siguiente().className).toContain('wrap-anywhere');
      expect(itemsTemario()[3].querySelector('a')).not.toBeNull();
    });

    it('reprobado no ofrece la siguiente lección', async () => {
      obtenerLeccion.mockReset();
      obtenerLeccion
        .mockResolvedValueOnce(cuestionarioDePrueba())
        .mockResolvedValue(
          cuestionarioDePrueba({ intentos: 2, intentosRestantes: 1, mejorNota: 0 }),
        );
      obtenerProgreso.mockReset();
      obtenerProgreso.mockResolvedValue(
        conCierre(['completada', 'completada', 'disponible', 'bloqueada']),
      );
      rendirCuestionario.mockResolvedValue({
        ...resultadoAprobado,
        nota: 0,
        aprobadoEnEsteIntento: false,
        aprobado: false,
        mejorNota: 0,
      });
      await montar('/cursos/7/lecciones/33');

      await pulsar(opcion('Un servidor'));
      await pulsar(boton('Enviar respuestas'));
      await esperar();

      expect(leccion().querySelector('[role="status"]').textContent).toContain('No aprobaste');
      expect(siguiente()).toBeUndefined();
    });
  });

  describe('errores', () => {
    it('una lección bloqueada muestra el mensaje y lleva a la primera disponible, con el temario visible', async () => {
      obtenerLeccion.mockRejectedValue(
        falla(403, 'LECCION_BLOQUEADA', 'Completa «Componentes» para abrir esta lección'),
      );
      await montar('/cursos/7/lecciones/33');

      expect(alerta()).toContain('Completa «Componentes» para abrir esta lección');
      const ir = leccion().querySelector('a');
      expect(ir.getAttribute('href')).toBe('/cursos/7/lecciones/32');
      expect(ir.textContent).toContain('Componentes');
      // Un título sin espacios se parte en vez de ensanchar la página.
      expect(ir.className).toContain('wrap-anywhere');
      expect(itemsTemario()).toHaveLength(3);
      expect(boton('Reintentar')).toBeUndefined();
    });

    it('sin inscripción lo dice y lleva al detalle del curso para inscribirse', async () => {
      obtenerLeccion.mockRejectedValue(
        falla(403, 'NO_INSCRITO', 'No estás inscrito en este curso'),
      );
      obtenerProgreso.mockRejectedValue(
        falla(403, 'NO_INSCRITO', 'No estás inscrito en este curso'),
      );
      await montar();

      expect(contenedor.querySelector('h1').textContent).toBe('No estás inscrito en este curso');
      const detalle = enlaces().find((a) => a.textContent === 'Ver el curso');
      expect(detalle.getAttribute('href')).toBe('/cursos/7');
      expect(boton('Reintentar')).toBeUndefined();
    });

    it('una lección inexistente muestra "no encontrada"', async () => {
      obtenerLeccion.mockRejectedValue(falla(404, 'NO_ENCONTRADO', 'Lección no encontrada'));
      await montar();

      expect(contenedor.querySelector('h1').textContent).toBe('Lección no encontrada');
      expect(boton('Reintentar')).toBeUndefined();
    });

    it('un error inesperado se muestra y Reintentar vuelve a pedir la lección', async () => {
      obtenerLeccion.mockRejectedValueOnce(falla(500, 'ERROR_INTERNO', 'Algo falló'));
      await montar();
      expect(alerta()).toContain('Algo falló');

      await pulsar(boton('Reintentar'));

      expect(obtenerLeccion).toHaveBeenCalledTimes(2);
      expect(contenedor.querySelector('h1').textContent).toBe('Componentes');
    });

    it('si fallan las dos peticiones muestra un solo error y Reintentar vuelve a pedir ambas', async () => {
      obtenerLeccion.mockRejectedValueOnce(falla(500, 'ERROR_INTERNO', 'Algo falló'));
      obtenerProgreso.mockRejectedValueOnce(falla(500, 'ERROR_INTERNO', 'Algo falló'));
      await montar();

      expect(titulos()).toEqual(['Lección']);
      expect(alertas()).toEqual(['Algo fallóReintentar']);

      await pulsar(boton('Reintentar'));

      expect(obtenerLeccion).toHaveBeenCalledTimes(2);
      expect(obtenerProgreso).toHaveBeenCalledTimes(2);
      expect(titulos()).toEqual(['Componentes']);
      expect(itemsTemario()).toHaveLength(3);
      expect(alertas()).toEqual([]);
    });

    it('si la lección falla y el progreso sigue cargando, muestra un solo aviso de carga', async () => {
      obtenerLeccion.mockRejectedValue(falla(500, 'ERROR_INTERNO', 'Algo falló'));
      obtenerProgreso.mockReturnValue(new Promise(() => {}));
      await montar();

      expect(titulos()).toEqual(['Lección']);
      expect(cargas()).toEqual(['Cargando…']);
      expect(alertas()).toEqual([]);
    });

    it('si solo falla la lección, conserva el título y el temario', async () => {
      obtenerLeccion.mockRejectedValue(falla(500, 'ERROR_INTERNO', 'Algo falló'));
      await montar();

      expect(titulos()).toEqual(['Lección']);
      expect(alertas()).toEqual(['Algo fallóReintentar']);
      expect(itemsTemario()).toHaveLength(3);
    });

    it('si solo falla el progreso, la lección se ve y Reintentar vuelve a pedir el temario', async () => {
      obtenerProgreso.mockRejectedValueOnce(falla(500, 'ERROR_INTERNO', 'Algo falló'));
      await montar();

      expect(titulos()).toEqual(['Componentes']);
      expect(alertas()).toEqual(['Algo fallóReintentar']);

      await pulsar(boton('Reintentar'));

      expect(obtenerLeccion).toHaveBeenCalledTimes(1);
      expect(itemsTemario()).toHaveLength(3);
    });

    it('si falla la recarga de las dos tras completar, muestra un solo error', async () => {
      completarLeccion.mockResolvedValue({ cursoCompletado: false });
      await montar();
      obtenerLeccion.mockRejectedValue(falla(500, 'ERROR_INTERNO', 'Algo falló'));
      obtenerProgreso.mockRejectedValue(falla(500, 'ERROR_INTERNO', 'Algo falló'));

      await pulsar(boton('Marcar como completada'));

      expect(titulos()).toEqual(['Lección']);
      expect(alertas()).toEqual(['Algo fallóReintentar']);
    });

    it('una lección bloqueada se muestra aunque falle el progreso', async () => {
      obtenerLeccion.mockRejectedValue(
        falla(403, 'LECCION_BLOQUEADA', 'Completa «Componentes» para abrir esta lección'),
      );
      obtenerProgreso.mockRejectedValue(falla(500, 'ERROR_INTERNO', 'Algo falló'));
      await montar('/cursos/7/lecciones/33');

      expect(titulos()).toEqual(['Lección bloqueada']);
      expect(alertas()).toEqual([
        'Completa «Componentes» para abrir esta lección',
        'Algo fallóReintentar',
      ]);
    });
  });

  it('si la lección es de otro curso, redirige a la ruta con su curso', async () => {
    obtenerProgreso.mockImplementation((cursoId) =>
      cursoId === '7'
        ? Promise.resolve(progresoDePrueba())
        : Promise.reject(falla(403, 'NO_INSCRITO', 'No estás inscrito en este curso')),
    );
    const router = await montar('/cursos/9/lecciones/32');
    await esperar();

    expect(router.state.location.pathname).toBe('/cursos/7/lecciones/32');
    expect(contenedor.querySelector('h1').textContent).toBe('Componentes');
    expect(obtenerProgreso).toHaveBeenLastCalledWith('7');
  });
});
