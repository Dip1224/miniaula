// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { obtenerMiCurso } from '../services/cursosInstructor.js';
import { actualizarLeccion, crearLeccion } from '../services/lecciones.js';
import EditorLeccion from './EditorLeccion.jsx';

vi.mock('../services/cursosInstructor.js', () => ({
  obtenerMiCurso: vi.fn(),
  crearCurso: vi.fn(),
  actualizarCurso: vi.fn(),
  cambiarEstadoCurso: vi.fn(),
  eliminarCurso: vi.fn(),
}));

vi.mock('../services/lecciones.js', () => ({
  crearLeccion: vi.fn(),
  actualizarLeccion: vi.fn(),
  eliminarLeccion: vi.fn(),
  reordenarLecciones: vi.fn(),
}));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let raiz;
let contenedor;

const PROTOTIPOS = {
  INPUT: HTMLInputElement.prototype,
  TEXTAREA: HTMLTextAreaElement.prototype,
  SELECT: HTMLSelectElement.prototype,
};

function leccionDeContenido(cambios = {}) {
  return {
    id: 21,
    titulo: 'Qué es React',
    tipo: 'contenido',
    orden: 1,
    contenido: 'Una biblioteca para interfaces',
    videoUrl: null,
    notaMinima: null,
    totalPreguntas: 0,
    rendida: false,
    ...cambios,
  };
}

function cuestionario(cambios = {}) {
  return {
    id: 22,
    titulo: 'Repaso',
    tipo: 'cuestionario',
    orden: 2,
    contenido: null,
    videoUrl: null,
    notaMinima: 70,
    totalPreguntas: 4,
    rendida: false,
    ...cambios,
  };
}

function cursoCon(lecciones) {
  return {
    id: 7,
    titulo: 'React desde cero',
    descripcion: null,
    categoria: 'programacion',
    nivel: 'basico',
    estado: 'borrador',
    creadoEn: '2026-11-12T14:00:00.000Z',
    totalLecciones: lecciones.length,
    totalInscritos: 0,
    lecciones,
  };
}

function errorDeApi(status, error) {
  return { response: { status, data: { error } } };
}

async function esperar() {
  await act(async () => {
    await new Promise((resolver) => setTimeout(resolver, 0));
  });
}

async function montar(rutaInicial) {
  const router = createMemoryRouter(
    [
      { path: '/instructor/cursos/:id', element: <p>Editor del curso</p> },
      { path: '/instructor/cursos/:cursoId/lecciones/nueva', element: <EditorLeccion /> },
      { path: '/instructor/cursos/:cursoId/lecciones/:id', element: <EditorLeccion /> },
    ],
    { initialEntries: [rutaInicial] },
  );
  await act(async () => {
    raiz.render(<RouterProvider router={router} />);
  });
  await esperar();
  return router;
}

function campo(nombre) {
  return contenedor.querySelector(`#leccion-${nombre}`);
}

function errorDe(nombre) {
  return contenedor.querySelector(`#leccion-${nombre}-error`)?.textContent ?? null;
}

async function escribir(nombre, valor) {
  const elemento = campo(nombre);
  const { set } = Object.getOwnPropertyDescriptor(PROTOTIPOS[elemento.tagName], 'value');
  await act(async () => {
    set.call(elemento, valor);
    const evento = elemento.tagName === 'SELECT' ? 'change' : 'input';
    elemento.dispatchEvent(new Event(evento, { bubbles: true }));
  });
}

function boton(texto) {
  return [...contenedor.querySelectorAll('button')].find((b) => b.textContent === texto);
}

async function pulsar(elemento) {
  await act(async () => {
    elemento.click();
  });
  await esperar();
}

function alerta() {
  return contenedor.querySelector('[role="alert"]')?.textContent ?? null;
}

beforeEach(() => {
  vi.resetAllMocks();
  contenedor = document.createElement('div');
  document.body.append(contenedor);
  raiz = createRoot(contenedor);
});

afterEach(() => {
  vi.restoreAllMocks();
  act(() => raiz.unmount());
  contenedor.remove();
});

describe('EditorLeccion: nueva', () => {
  it('empieza como contenido, con contenido y video y sin nota mínima', async () => {
    await montar('/instructor/cursos/7/lecciones/nueva');

    for (const nombre of ['tipo', 'titulo', 'contenido', 'videoUrl']) {
      expect(contenedor.querySelector(`label[for="leccion-${nombre}"]`)).not.toBeNull();
    }
    expect(campo('tipo').value).toBe('contenido');
    expect(campo('notaMinima')).toBeNull();
    expect(obtenerMiCurso).not.toHaveBeenCalled();
  });

  it('al elegir cuestionario desaparecen contenido y video y aparece nota mínima', async () => {
    await montar('/instructor/cursos/7/lecciones/nueva');

    await escribir('tipo', 'cuestionario');

    expect(campo('contenido')).toBeNull();
    expect(campo('videoUrl')).toBeNull();
    expect(campo('notaMinima')).not.toBeNull();
    expect(contenedor.querySelector('label[for="leccion-notaMinima"]')).not.toBeNull();
  });

  it('crea una lección de contenido con los datos recortados y vuelve al curso', async () => {
    crearLeccion.mockResolvedValue(leccionDeContenido());
    const router = await montar('/instructor/cursos/7/lecciones/nueva');

    await escribir('titulo', '  Qué es React  ');
    await escribir('contenido', ' Una biblioteca para interfaces ');
    await pulsar(boton('Crear lección'));

    expect(crearLeccion).toHaveBeenCalledWith('7', {
      tipo: 'contenido',
      titulo: 'Qué es React',
      contenido: 'Una biblioteca para interfaces',
      videoUrl: null,
    });
    expect(router.state.location.pathname).toBe('/instructor/cursos/7');
  });

  it('un cuestionario se manda solo con título y nota mínima, aunque antes se escribiera contenido', async () => {
    crearLeccion.mockResolvedValue(cuestionario());
    await montar('/instructor/cursos/7/lecciones/nueva');

    await escribir('contenido', 'Texto que ya no va');
    await escribir('videoUrl', 'https://video.example/1');
    await escribir('tipo', 'cuestionario');
    await escribir('titulo', 'Repaso');
    await escribir('notaMinima', '70');
    await pulsar(boton('Crear lección'));

    expect(crearLeccion).toHaveBeenCalledWith('7', {
      tipo: 'cuestionario',
      titulo: 'Repaso',
      notaMinima: 70,
    });
  });

  it('valida en la página antes de enviar', async () => {
    await montar('/instructor/cursos/7/lecciones/nueva');

    await escribir('titulo', 'ab');
    await escribir('videoUrl', 'ftp://video.example/1');
    await pulsar(boton('Crear lección'));

    expect(crearLeccion).not.toHaveBeenCalled();
    expect(errorDe('titulo')).toBe('El título debe tener al menos 3 caracteres');
    expect(errorDe('contenido')).toBe('Escribe el contenido de la lección');
    expect(errorDe('videoUrl')).toBe('Debe ser una URL http o https');
    expect(campo('titulo').getAttribute('aria-invalid')).toBe('true');
  });

  it('un cuestionario exige una nota mínima entera de 0 a 100', async () => {
    await montar('/instructor/cursos/7/lecciones/nueva');

    await escribir('tipo', 'cuestionario');
    await escribir('titulo', 'Repaso');
    await pulsar(boton('Crear lección'));
    expect(errorDe('notaMinima')).toBe('La nota mínima es un número entero de 0 a 100');

    await escribir('notaMinima', '101');
    await pulsar(boton('Crear lección'));
    expect(errorDe('notaMinima')).toBe('La nota mínima es un número entero de 0 a 100');
    expect(crearLeccion).not.toHaveBeenCalled();
  });

  it('un 400 de la API con details muestra cada error debajo de su campo', async () => {
    crearLeccion.mockRejectedValue(
      errorDeApi(400, {
        code: 'VALIDACION',
        message: 'Datos inválidos',
        details: [{ campo: 'contenido', mensaje: 'Demasiado largo' }],
      }),
    );
    await montar('/instructor/cursos/7/lecciones/nueva');

    await escribir('titulo', 'Qué es React');
    await escribir('contenido', 'Texto');
    await pulsar(boton('Crear lección'));

    expect(errorDe('contenido')).toBe('Demasiado largo');
    expect(alerta()).toBeNull();
  });

  it('un 422 se muestra arriba del formulario y se queda en la página', async () => {
    crearLeccion.mockRejectedValue(
      errorDeApi(422, {
        code: 'LIMITE_DE_LECCIONES',
        message: 'El curso ya tiene 100 lecciones',
      }),
    );
    const router = await montar('/instructor/cursos/7/lecciones/nueva');

    await escribir('titulo', 'Qué es React');
    await escribir('contenido', 'Texto');
    await pulsar(boton('Crear lección'));

    expect(alerta()).toContain('El curso ya tiene 100 lecciones');
    expect(router.state.location.pathname).toBe('/instructor/cursos/7/lecciones/nueva');
  });

  it('mientras se envía, el botón queda deshabilitado (sin doble envío)', async () => {
    crearLeccion.mockReturnValue(new Promise(() => {}));
    await montar('/instructor/cursos/7/lecciones/nueva');

    await escribir('titulo', 'Qué es React');
    await escribir('contenido', 'Texto');
    await pulsar(boton('Crear lección'));

    expect(boton('Crear lección').disabled).toBe(true);
    await pulsar(boton('Crear lección'));
    expect(crearLeccion).toHaveBeenCalledTimes(1);
  });
});

describe('EditorLeccion: editar', () => {
  it('carga la lección del curso en el formulario; el tipo se ve pero no se cambia', async () => {
    obtenerMiCurso.mockResolvedValue(
      cursoCon([leccionDeContenido({ videoUrl: 'https://video.example/1' }), cuestionario()]),
    );
    await montar('/instructor/cursos/7/lecciones/21');

    expect(obtenerMiCurso).toHaveBeenCalledWith('7');
    expect(campo('titulo').value).toBe('Qué es React');
    expect(campo('contenido').value).toBe('Una biblioteca para interfaces');
    expect(campo('videoUrl').value).toBe('https://video.example/1');
    expect(contenedor.querySelector('select#leccion-tipo')).toBeNull();
    expect(contenedor.textContent).toContain('Contenido');
  });

  it('un video null queda vacío y guardar manda null', async () => {
    obtenerMiCurso.mockResolvedValue(cursoCon([leccionDeContenido()]));
    actualizarLeccion.mockResolvedValue(leccionDeContenido({ titulo: 'Hooks' }));
    const router = await montar('/instructor/cursos/7/lecciones/21');

    expect(campo('videoUrl').value).toBe('');
    await escribir('titulo', 'Hooks');
    await pulsar(boton('Guardar lección'));

    expect(actualizarLeccion).toHaveBeenCalledWith(21, {
      tipo: 'contenido',
      titulo: 'Hooks',
      contenido: 'Una biblioteca para interfaces',
      videoUrl: null,
    });
    expect(router.state.location.pathname).toBe('/instructor/cursos/7');
  });

  it('un cuestionario muestra su nota mínima y enlaza a sus preguntas', async () => {
    obtenerMiCurso.mockResolvedValue(cursoCon([leccionDeContenido(), cuestionario()]));
    await montar('/instructor/cursos/7/lecciones/22');

    expect(campo('notaMinima').value).toBe('70');
    expect(campo('contenido')).toBeNull();
    expect(
      contenedor.querySelector('a[href="/instructor/cursos/7/lecciones/22/preguntas"]'),
    ).not.toBeNull();
    expect(contenedor.textContent).toContain('4 preguntas');
  });

  it('un cuestionario ya rendido no deja cambiar la nota mínima y lo explica', async () => {
    obtenerMiCurso.mockResolvedValue(cursoCon([cuestionario({ rendida: true })]));
    actualizarLeccion.mockResolvedValue(cuestionario({ titulo: 'Repaso final', rendida: true }));
    await montar('/instructor/cursos/7/lecciones/22');

    expect(campo('notaMinima').readOnly).toBe(true);
    expect(contenedor.textContent).toContain('ya rindieron este cuestionario');

    await escribir('titulo', 'Repaso final');
    await pulsar(boton('Guardar lección'));
    expect(actualizarLeccion).toHaveBeenCalledWith(22, {
      tipo: 'cuestionario',
      titulo: 'Repaso final',
      notaMinima: 70,
    });
  });

  it('una lección que no está en el curso de la ruta dice "Lección no encontrada" y enlaza al curso', async () => {
    obtenerMiCurso.mockResolvedValue(cursoCon([leccionDeContenido()]));
    await montar('/instructor/cursos/7/lecciones/99');

    expect(contenedor.querySelector('h1').textContent).toBe('Lección no encontrada');
    expect(contenedor.querySelector('a[href="/instructor/cursos/7"]')).not.toBeNull();
    expect(campo('titulo')).toBeNull();
  });

  it.each([
    [403, 'SIN_PERMISO', 'Sin permiso', 'Este curso es de otro instructor'],
    [404, 'NO_ENCONTRADO', 'Curso no encontrado', 'El curso no existe'],
  ])('un %i al cargar el curso ofrece volver a mis cursos, sin Reintentar', async (...caso) => {
    const [status, code, titulo, texto] = caso;
    obtenerMiCurso.mockRejectedValue(errorDeApi(status, { code, message: 'Error' }));
    await montar('/instructor/cursos/7/lecciones/21');

    expect(contenedor.querySelector('h1').textContent).toBe(titulo);
    expect(contenedor.textContent).toContain(texto);
    expect(boton('Reintentar')).toBeUndefined();
    expect(contenedor.querySelector('a[href="/instructor/cursos/7"]')).toBeNull();
    const volver = [...contenedor.querySelectorAll('a')].find(
      (a) => a.textContent === 'Ir a mis cursos',
    );
    expect(volver.getAttribute('href')).toBe('/instructor/cursos');
  });

  it('un error inesperado al cargar el curso se muestra con reintento', async () => {
    obtenerMiCurso.mockRejectedValueOnce(
      errorDeApi(500, { code: 'ERROR_INTERNO', message: 'Algo falló' }),
    );
    await montar('/instructor/cursos/7/lecciones/21');

    expect(alerta()).toContain('Algo falló');
    obtenerMiCurso.mockResolvedValue(cursoCon([leccionDeContenido()]));
    await pulsar(boton('Reintentar'));
    expect(campo('titulo').value).toBe('Qué es React');
  });

  it('un 422 al guardar se muestra arriba y se queda en la página', async () => {
    obtenerMiCurso.mockResolvedValue(cursoCon([cuestionario()]));
    actualizarLeccion.mockRejectedValue(
      errorDeApi(422, {
        code: 'CURSO_CON_AVANCE',
        message: 'La nota mínima ya no se puede cambiar',
      }),
    );
    const router = await montar('/instructor/cursos/7/lecciones/22');

    await escribir('notaMinima', '80');
    await pulsar(boton('Guardar lección'));

    expect(alerta()).toContain('La nota mínima ya no se puede cambiar');
    expect(router.state.location.pathname).toBe('/instructor/cursos/7/lecciones/22');
  });
});

describe('EditorLeccion: ids de la ruta', () => {
  it.each([
    ['/instructor/cursos/abc/lecciones/nueva', 'Curso no encontrado'],
    ['/instructor/cursos/0/lecciones/21', 'Curso no encontrado'],
    ['/instructor/cursos/7/lecciones/1e3', 'Lección no encontrada'],
    ['/instructor/cursos/7/lecciones/99999999999', 'Lección no encontrada'],
  ])('%s muestra "%s" sin llamar a la API', async (ruta, titulo) => {
    await montar(ruta);

    expect(contenedor.querySelector('h1').textContent).toBe(titulo);
    expect(obtenerMiCurso).not.toHaveBeenCalled();
    expect(campo('titulo')).toBeNull();
  });
});
