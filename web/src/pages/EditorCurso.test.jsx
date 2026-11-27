// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  actualizarCurso,
  cambiarEstadoCurso,
  crearCurso,
  eliminarCurso,
  obtenerMiCurso,
} from '../services/cursosInstructor.js';
import { eliminarLeccion, reordenarLecciones } from '../services/lecciones.js';
import EditorCurso from './EditorCurso.jsx';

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

function cursoDetalle(cambios = {}) {
  return {
    id: 7,
    titulo: 'React desde cero',
    descripcion: 'Hooks y rutas',
    categoria: 'programacion',
    nivel: 'basico',
    estado: 'borrador',
    creadoEn: '2026-11-12T14:00:00.000Z',
    totalLecciones: 2,
    totalInscritos: 0,
    lecciones: [],
    ...cambios,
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
      { path: '/instructor/cursos', element: <p>Lista de cursos</p> },
      { path: '/instructor/cursos/nuevo', element: <EditorCurso /> },
      { path: '/instructor/cursos/:id', element: <EditorCurso /> },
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
  return contenedor.querySelector(`#curso-${nombre}`);
}

function errorDe(nombre) {
  return contenedor.querySelector(`#curso-${nombre}-error`)?.textContent ?? null;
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

async function llenarFormulario() {
  await escribir('titulo', '  Figma básico  ');
  await escribir('descripcion', 'Componentes y variantes');
  await escribir('categoria', 'diseno');
  await escribir('nivel', 'intermedio');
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

describe('EditorCurso: crear', () => {
  it('muestra el formulario vacío con sus etiquetas y sin acciones de estado', async () => {
    await montar('/instructor/cursos/nuevo');

    for (const nombre of ['titulo', 'descripcion', 'categoria', 'nivel']) {
      expect(contenedor.querySelector(`label[for="curso-${nombre}"]`)).not.toBeNull();
    }
    expect(campo('titulo').value).toBe('');
    expect(boton('Crear curso')).toBeDefined();
    expect(boton('Publicar')).toBeUndefined();
    expect(boton('Eliminar curso')).toBeUndefined();
    expect(obtenerMiCurso).not.toHaveBeenCalled();
  });

  it('crea el curso con los datos recortados y va a su editor', async () => {
    crearCurso.mockResolvedValue(cursoDetalle({ id: 12, titulo: 'Figma básico' }));
    obtenerMiCurso.mockResolvedValue(cursoDetalle({ id: 12, titulo: 'Figma básico' }));
    const router = await montar('/instructor/cursos/nuevo');

    await llenarFormulario();
    await pulsar(boton('Crear curso'));

    expect(crearCurso).toHaveBeenCalledWith({
      titulo: 'Figma básico',
      descripcion: 'Componentes y variantes',
      categoria: 'diseno',
      nivel: 'intermedio',
    });
    expect(router.state.location.pathname).toBe('/instructor/cursos/12');
  });

  it('valida en la página antes de enviar', async () => {
    await montar('/instructor/cursos/nuevo');

    await escribir('titulo', 'ab');
    await pulsar(boton('Crear curso'));

    expect(errorDe('titulo')).toBeTruthy();
    expect(errorDe('categoria')).toBeTruthy();
    expect(errorDe('nivel')).toBeTruthy();
    expect(campo('titulo').getAttribute('aria-invalid')).toBe('true');
    expect(crearCurso).not.toHaveBeenCalled();
  });

  it('un 400 de la API con details muestra cada error debajo de su campo', async () => {
    crearCurso.mockRejectedValue(
      errorDeApi(400, {
        code: 'VALIDACION',
        message: 'Datos inválidos',
        details: [{ campo: 'titulo', mensaje: 'El título no es válido' }],
      }),
    );
    const router = await montar('/instructor/cursos/nuevo');

    await llenarFormulario();
    await pulsar(boton('Crear curso'));

    expect(errorDe('titulo')).toBe('El título no es válido');
    expect(alerta()).toBeNull();
    expect(router.state.location.pathname).toBe('/instructor/cursos/nuevo');
  });

  it('sin conexión muestra el mensaje arriba del formulario', async () => {
    crearCurso.mockRejectedValue(new Error('Network Error'));
    await montar('/instructor/cursos/nuevo');

    await llenarFormulario();
    await pulsar(boton('Crear curso'));

    expect(alerta()).toContain('No se pudo conectar con el servidor');
  });

  it('mientras se envía, el botón queda deshabilitado (sin doble envío)', async () => {
    crearCurso.mockReturnValue(new Promise(() => {}));
    await montar('/instructor/cursos/nuevo');

    await llenarFormulario();
    await pulsar(boton('Crear curso'));
    const enviando = [...contenedor.querySelectorAll('button[type="submit"]')][0];
    await pulsar(enviando);

    expect(enviando.disabled).toBe(true);
    expect(crearCurso).toHaveBeenCalledTimes(1);
  });
});

describe('EditorCurso: editar', () => {
  it('mientras carga muestra el aviso de carga', async () => {
    obtenerMiCurso.mockReturnValue(new Promise(() => {}));
    await montar('/instructor/cursos/7');

    expect(contenedor.querySelector('[role="status"]').textContent).toContain('Cargando');
    expect(obtenerMiCurso).toHaveBeenCalledWith('7');
  });

  it('carga el curso en el formulario y muestra su estado', async () => {
    obtenerMiCurso.mockResolvedValue(cursoDetalle());
    await montar('/instructor/cursos/7');

    expect(campo('titulo').value).toBe('React desde cero');
    expect(campo('descripcion').value).toBe('Hooks y rutas');
    expect(campo('categoria').value).toBe('programacion');
    expect(campo('nivel').value).toBe('basico');
    expect(contenedor.textContent).toContain('Borrador');
  });

  it('una descripción null queda vacía en el formulario', async () => {
    obtenerMiCurso.mockResolvedValue(cursoDetalle({ descripcion: null }));
    await montar('/instructor/cursos/7');

    expect(campo('descripcion').value).toBe('');
  });

  it.each([
    [403, 'SIN_PERMISO', 'Sin permiso', 'Este curso es de otro instructor'],
    [404, 'NO_ENCONTRADO', 'Curso no encontrado', 'El curso no existe'],
  ])('un %i al cargar ofrece volver a mis cursos, sin Reintentar', async (...caso) => {
    const [status, code, titulo, texto] = caso;
    obtenerMiCurso.mockRejectedValue(errorDeApi(status, { code, message: 'Error' }));
    await montar('/instructor/cursos/7');

    expect(contenedor.querySelector('h1').textContent).toBe(titulo);
    expect(contenedor.textContent).toContain(texto);
    expect(boton('Reintentar')).toBeUndefined();
    const volver = [...contenedor.querySelectorAll('a')].find(
      (a) => a.textContent === 'Ir a mis cursos',
    );
    expect(volver.getAttribute('href')).toBe('/instructor/cursos');
  });

  it('un error inesperado al cargar se muestra y Reintentar vuelve a pedir', async () => {
    obtenerMiCurso.mockRejectedValueOnce(
      errorDeApi(500, { code: 'ERROR_INTERNO', message: 'Algo falló' }),
    );
    await montar('/instructor/cursos/7');

    expect(contenedor.querySelector('h1').textContent).toBe('Editar curso');
    expect(alerta()).toContain('Algo falló');
    obtenerMiCurso.mockResolvedValue(cursoDetalle());
    await pulsar(boton('Reintentar'));
    expect(campo('titulo').value).toBe('React desde cero');
  });

  it.each(['abc', '0', '2147483648'])('un id inválido (%s) no llama a la API', async (id) => {
    await montar(`/instructor/cursos/${id}`);

    expect(obtenerMiCurso).not.toHaveBeenCalled();
    expect(contenedor.textContent).toContain('Curso no encontrado');
  });

  it('guarda los cambios y lo avisa', async () => {
    obtenerMiCurso.mockResolvedValue(cursoDetalle());
    actualizarCurso.mockResolvedValue(
      cursoDetalle({ titulo: 'React avanzado', nivel: 'avanzado' }),
    );
    await montar('/instructor/cursos/7');

    await escribir('titulo', 'React avanzado');
    await escribir('nivel', 'avanzado');
    await pulsar(boton('Guardar cambios'));

    expect(actualizarCurso).toHaveBeenCalledWith(7, {
      titulo: 'React avanzado',
      descripcion: 'Hooks y rutas',
      categoria: 'programacion',
      nivel: 'avanzado',
    });
    expect(contenedor.querySelector('[role="status"]').textContent).toContain('Cambios guardados');
  });

  it('un 400 al guardar se muestra debajo del título', async () => {
    obtenerMiCurso.mockResolvedValue(cursoDetalle());
    actualizarCurso.mockRejectedValue(
      errorDeApi(400, {
        code: 'VALIDACION',
        message: 'Datos inválidos',
        details: [{ campo: 'titulo', mensaje: 'Debe tener al menos 3 caracteres' }],
      }),
    );
    await montar('/instructor/cursos/7');

    await pulsar(boton('Guardar cambios'));

    expect(errorDe('titulo')).toBe('Debe tener al menos 3 caracteres');
  });
});

describe('EditorCurso: estado y borrado', () => {
  it.each([
    ['borrador', 'Publicar', 'Archivar'],
    ['publicado', 'Archivar', 'Publicar'],
    ['archivado', 'Publicar', 'Archivar'],
  ])('un curso en %s ofrece %s y no %s', async (estado, ofrece, noOfrece) => {
    obtenerMiCurso.mockResolvedValue(cursoDetalle({ estado }));
    await montar('/instructor/cursos/7');

    expect(boton(ofrece)).toBeDefined();
    expect(boton(noOfrece)).toBeUndefined();
  });

  it('publicar cambia el estado en la página', async () => {
    obtenerMiCurso.mockResolvedValue(cursoDetalle());
    cambiarEstadoCurso.mockResolvedValue(cursoDetalle({ estado: 'publicado' }));
    await montar('/instructor/cursos/7');

    await pulsar(boton('Publicar'));

    expect(cambiarEstadoCurso).toHaveBeenCalledWith(7, 'publicado');
    expect(contenedor.textContent).toContain('Publicado');
    expect(boton('Archivar')).toBeDefined();
    expect(boton('Publicar')).toBeUndefined();
  });

  it('un 422 al publicar se muestra arriba y el estado no cambia', async () => {
    obtenerMiCurso.mockResolvedValue(cursoDetalle());
    cambiarEstadoCurso.mockRejectedValue(
      errorDeApi(422, {
        code: 'CUESTIONARIO_SIN_PREGUNTAS',
        message: 'La lección «Repaso» no tiene preguntas',
      }),
    );
    await montar('/instructor/cursos/7');

    await pulsar(boton('Publicar'));

    expect(alerta()).toContain('La lección «Repaso» no tiene preguntas');
    expect(boton('Publicar')).toBeDefined();
  });

  it('mientras cambia el estado, las acciones quedan deshabilitadas', async () => {
    obtenerMiCurso.mockResolvedValue(cursoDetalle());
    cambiarEstadoCurso.mockReturnValue(new Promise(() => {}));
    await montar('/instructor/cursos/7');

    await pulsar(boton('Publicar'));

    expect(boton('Publicar').disabled).toBe(true);
    expect(boton('Eliminar curso').disabled).toBe(true);
  });

  it('eliminar pide confirmación en la página; cancelar no borra', async () => {
    const confirmar = vi.spyOn(window, 'confirm');
    obtenerMiCurso.mockResolvedValue(cursoDetalle());
    await montar('/instructor/cursos/7');

    await pulsar(boton('Eliminar curso'));
    expect(contenedor.textContent).toContain('React desde cero');
    expect(boton('Sí, eliminar')).toBeDefined();

    await pulsar(boton('Cancelar'));
    expect(boton('Sí, eliminar')).toBeUndefined();
    expect(eliminarCurso).not.toHaveBeenCalled();
    expect(confirmar).not.toHaveBeenCalled();
  });

  it('confirmar el borrado elimina y vuelve a mis cursos', async () => {
    obtenerMiCurso.mockResolvedValue(cursoDetalle());
    eliminarCurso.mockResolvedValue('');
    const router = await montar('/instructor/cursos/7');

    await pulsar(boton('Eliminar curso'));
    await pulsar(boton('Sí, eliminar'));

    expect(eliminarCurso).toHaveBeenCalledWith(7);
    expect(router.state.location.pathname).toBe('/instructor/cursos');
  });

  it('un 422 al eliminar se muestra arriba y se queda en el editor', async () => {
    obtenerMiCurso.mockResolvedValue(cursoDetalle());
    eliminarCurso.mockRejectedValue(
      errorDeApi(422, {
        code: 'CURSO_CON_INSCRITOS',
        message: 'El curso tiene estudiantes inscritos: no se puede eliminar; puedes archivarlo',
      }),
    );
    const router = await montar('/instructor/cursos/7');

    await pulsar(boton('Eliminar curso'));
    await pulsar(boton('Sí, eliminar'));

    expect(alerta()).toContain('El curso tiene estudiantes inscritos');
    expect(router.state.location.pathname).toBe('/instructor/cursos/7');
  });

  it('con inscritos, eliminar queda deshabilitado con el motivo a la vista', async () => {
    obtenerMiCurso.mockResolvedValue(cursoDetalle({ estado: 'publicado', totalInscritos: 3 }));
    await montar('/instructor/cursos/7');

    expect(boton('Eliminar curso').disabled).toBe(true);
    expect(contenedor.textContent).toContain('3 inscritos');
  });
});

function leccion(id, orden, cambios = {}) {
  return {
    id,
    titulo: `Lección ${id}`,
    tipo: 'contenido',
    orden,
    contenido: 'Texto',
    videoUrl: null,
    notaMinima: null,
    totalPreguntas: 0,
    rendida: false,
    ...cambios,
  };
}

function tresLecciones() {
  return [
    leccion(11, 1, { titulo: 'Qué es React' }),
    leccion(12, 2, { titulo: 'Componentes' }),
    leccion(13, 3, {
      titulo: 'Repaso',
      tipo: 'cuestionario',
      contenido: null,
      notaMinima: 70,
      totalPreguntas: 0,
    }),
  ];
}

function filas() {
  return [...contenedor.querySelectorAll('[aria-label="Lecciones del curso"] li')];
}

function titulosEnOrden() {
  return filas().map((fila) => fila.querySelector('h3').textContent);
}

function botonEn(fila, texto) {
  return [...fila.querySelectorAll('button')].find((b) => b.textContent === texto);
}

function enlace(texto) {
  return [...contenedor.querySelectorAll('a')].find((a) => a.textContent.includes(texto));
}

async function montarConLecciones(cambios = {}) {
  obtenerMiCurso.mockResolvedValue(
    cursoDetalle({ totalLecciones: 3, lecciones: tresLecciones(), ...cambios }),
  );
  return montar('/instructor/cursos/7');
}

describe('EditorCurso: lecciones', () => {
  it('muestra las lecciones en orden con su tipo', async () => {
    await montarConLecciones();

    expect(titulosEnOrden()).toEqual(['Qué es React', 'Componentes', 'Repaso']);
    expect(filas()[0].textContent).toContain('Contenido');
    expect(filas()[2].textContent).toContain('Cuestionario');
  });

  it('un cuestionario sin preguntas lo avisa y enlaza a sus preguntas', async () => {
    await montarConLecciones();

    expect(filas()[2].textContent).toContain('Este cuestionario todavía no tiene preguntas');
    expect(
      filas()[2].querySelector('a[href="/instructor/cursos/7/lecciones/13/preguntas"]'),
    ).not.toBeNull();
    expect(filas()[0].textContent).not.toContain('preguntas');
  });

  it('cada lección enlaza a su editor y hay un enlace para agregar otra', async () => {
    await montarConLecciones();

    expect(filas()[1].querySelector('a[href="/instructor/cursos/7/lecciones/12"]')).not.toBeNull();
    expect(enlace('Agregar lección').getAttribute('href')).toBe(
      '/instructor/cursos/7/lecciones/nueva',
    );
  });

  it('sin lecciones lo dice y deja agregar la primera', async () => {
    obtenerMiCurso.mockResolvedValue(cursoDetalle({ totalLecciones: 0, lecciones: [] }));
    await montar('/instructor/cursos/7');

    expect(contenedor.textContent).toContain('Este curso todavía no tiene lecciones');
    expect(enlace('Agregar lección')).toBeDefined();
  });

  it('la primera no se puede subir y la última no se puede bajar', async () => {
    await montarConLecciones();
    const [primera, segunda, ultima] = filas();

    expect(botonEn(primera, 'Subir').disabled).toBe(true);
    expect(botonEn(primera, 'Bajar').disabled).toBe(false);
    expect(botonEn(segunda, 'Subir').disabled).toBe(false);
    expect(botonEn(ultima, 'Bajar').disabled).toBe(true);
  });

  it('bajar manda la lista completa en el orden nuevo y muestra el de la respuesta', async () => {
    const [a, b, c] = tresLecciones();
    reordenarLecciones.mockResolvedValue({
      lecciones: [
        { ...b, orden: 1 },
        { ...a, orden: 2 },
        { ...c, orden: 3 },
      ],
    });
    await montarConLecciones();

    await pulsar(botonEn(filas()[0], 'Bajar'));

    expect(reordenarLecciones).toHaveBeenCalledWith(7, [12, 11, 13]);
    expect(titulosEnOrden()).toEqual(['Componentes', 'Qué es React', 'Repaso']);
  });

  it('mientras reordena, los botones de las lecciones quedan deshabilitados', async () => {
    reordenarLecciones.mockReturnValue(new Promise(() => {}));
    await montarConLecciones();

    await pulsar(botonEn(filas()[1], 'Subir'));

    expect(reordenarLecciones).toHaveBeenCalledTimes(1);
    expect(botonEn(filas()[1], 'Bajar').disabled).toBe(true);
    expect(botonEn(filas()[0], 'Eliminar').disabled).toBe(true);
  });

  it('un 400 al reordenar recarga la lista y avisa que cambió', async () => {
    reordenarLecciones.mockRejectedValue(
      errorDeApi(400, {
        code: 'VALIDACION',
        message: 'Datos inválidos',
        details: [{ campo: 'orden', mensaje: 'No coincide con las lecciones del curso' }],
      }),
    );
    await montarConLecciones();
    obtenerMiCurso.mockResolvedValue(
      cursoDetalle({ totalLecciones: 2, lecciones: tresLecciones().slice(1) }),
    );

    await pulsar(botonEn(filas()[0], 'Bajar'));
    await esperar();

    expect(obtenerMiCurso).toHaveBeenCalledTimes(2);
    expect(alerta()).toContain('Las lecciones cambiaron; vuelve a intentarlo');
    expect(titulosEnOrden()).toEqual(['Componentes', 'Repaso']);
  });

  it('un 422 al reordenar se muestra y el orden no cambia', async () => {
    reordenarLecciones.mockRejectedValue(
      errorDeApi(422, {
        code: 'CURSO_CON_AVANCE',
        message: 'El curso tiene estudiantes inscritos',
      }),
    );
    await montarConLecciones();

    await pulsar(botonEn(filas()[0], 'Bajar'));

    expect(alerta()).toContain('El curso tiene estudiantes inscritos');
    expect(titulosEnOrden()).toEqual(['Qué es React', 'Componentes', 'Repaso']);
  });

  it('con inscritos, subir, bajar y eliminar quedan deshabilitados con el motivo a la vista', async () => {
    await montarConLecciones({ estado: 'publicado', totalInscritos: 2 });

    for (const fila of filas()) {
      expect(botonEn(fila, 'Subir').disabled).toBe(true);
      expect(botonEn(fila, 'Bajar').disabled).toBe(true);
      expect(botonEn(fila, 'Eliminar').disabled).toBe(true);
    }
    expect(contenedor.textContent).toContain(
      'Con estudiantes inscritos no se pueden reordenar ni eliminar lecciones',
    );
    expect(enlace('Agregar lección')).toBeDefined();
    expect(filas()[0].querySelector('a[href="/instructor/cursos/7/lecciones/11"]')).not.toBeNull();
  });

  it('eliminar una lección pide confirmación en la página; cancelar no borra', async () => {
    await montarConLecciones();

    await pulsar(botonEn(filas()[1], 'Eliminar'));
    expect(contenedor.textContent).toContain('¿Eliminar «Componentes»?');

    await pulsar(boton('Cancelar'));
    expect(eliminarLeccion).not.toHaveBeenCalled();
    expect(contenedor.textContent).not.toContain('¿Eliminar «Componentes»?');
  });

  it('confirmar elimina la lección, renumera las siguientes y baja el total', async () => {
    eliminarLeccion.mockResolvedValue('');
    await montarConLecciones();

    await pulsar(botonEn(filas()[0], 'Eliminar'));
    await pulsar(boton('Sí, eliminar lección'));

    expect(eliminarLeccion).toHaveBeenCalledWith(11);
    expect(titulosEnOrden()).toEqual(['Componentes', 'Repaso']);
    expect(filas()[0].textContent).toContain('1.');
    expect(contenedor.textContent).toContain('2 lecciones');
  });

  it('un 422 al eliminar una lección se muestra y la lista queda igual', async () => {
    eliminarLeccion.mockRejectedValue(
      errorDeApi(422, {
        code: 'CURSO_SIN_LECCIONES',
        message: 'Un curso publicado necesita al menos una lección',
      }),
    );
    await montarConLecciones();

    await pulsar(botonEn(filas()[2], 'Eliminar'));
    await pulsar(boton('Sí, eliminar lección'));

    expect(alerta()).toContain('Un curso publicado necesita al menos una lección');
    expect(titulosEnOrden()).toEqual(['Qué es React', 'Componentes', 'Repaso']);
  });
});
