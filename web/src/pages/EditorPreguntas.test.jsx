// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BOTON_SECUNDARIO } from '../components/estilos.js';
import { escribir, esperar, pulsar } from '../pruebas/dom.js';
import { obtenerMiCurso } from '../services/cursosInstructor.js';
import { actualizarLeccion, obtenerMiLeccion } from '../services/lecciones.js';
import { actualizarPregunta, crearPregunta, eliminarPregunta } from '../services/preguntas.js';
import EditorPreguntas from './EditorPreguntas.jsx';

vi.mock('../services/cursosInstructor.js', () => ({ obtenerMiCurso: vi.fn() }));
vi.mock('../services/lecciones.js', () => ({
  obtenerMiLeccion: vi.fn(),
  actualizarLeccion: vi.fn(),
}));
vi.mock('../services/preguntas.js', () => ({
  crearPregunta: vi.fn(),
  actualizarPregunta: vi.fn(),
  eliminarPregunta: vi.fn(),
}));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let raiz;
let contenedor;

const PREGUNTA_1 = { id: 1, enunciado: '¿Cuánto es 1 + 1?', opciones: ['1', '2', '3'] };
const PREGUNTA_2 = { id: 2, enunciado: '¿Capital de Bolivia?', opciones: ['Sucre', 'La Paz'] };

function leccionDe(cambios = {}) {
  return {
    id: 22,
    titulo: 'Repaso',
    tipo: 'cuestionario',
    orden: 2,
    contenido: null,
    videoUrl: null,
    notaMinima: 70,
    totalPreguntas: 2,
    rendida: false,
    preguntas: [PREGUNTA_1, PREGUNTA_2],
    ...cambios,
  };
}

function cursoDe({ estado = 'borrador', lecciones } = {}) {
  return {
    id: 7,
    titulo: 'React desde cero',
    estado,
    lecciones: lecciones ?? [
      { id: 21, titulo: 'Intro', tipo: 'contenido', orden: 1 },
      { id: 22, titulo: 'Repaso', tipo: 'cuestionario', orden: 2 },
    ],
  };
}

function errorDeApi(status, error) {
  return { response: { status, data: { error } } };
}

function cargar({ curso = cursoDe(), leccion = leccionDe() } = {}) {
  obtenerMiCurso.mockResolvedValue(curso);
  obtenerMiLeccion.mockResolvedValue(leccion);
}

async function montar(ruta = '/instructor/cursos/7/lecciones/22/preguntas') {
  const router = createMemoryRouter(
    [
      { path: '/instructor/cursos', element: <p>Mis cursos</p> },
      { path: '/instructor/cursos/:id', element: <p>Editor del curso</p> },
      {
        path: '/instructor/cursos/:cursoId/lecciones/:id/preguntas',
        element: <EditorPreguntas />,
      },
    ],
    { initialEntries: [ruta] },
  );
  await act(async () => {
    raiz.render(<RouterProvider router={router} />);
  });
  await esperar();
  return router;
}

function boton(texto) {
  return [...contenedor.querySelectorAll('button')].find((b) => b.textContent === texto);
}

function botonPorEtiqueta(etiqueta) {
  return contenedor.querySelector(`button[aria-label="${etiqueta}"]`);
}

function campo(id) {
  return contenedor.querySelector(`#${id}`);
}

function error(id) {
  return contenedor.querySelector(`#${id}-error`)?.textContent ?? null;
}

function alertas() {
  return [...contenedor.querySelectorAll('[role="alert"]')].map((a) => a.textContent);
}

function formularios() {
  return [...contenedor.querySelectorAll('form[aria-label$="pregunta"]')];
}

function tarjetas() {
  return [...contenedor.querySelectorAll('ol > li')].filter((li) => !li.querySelector('form'));
}

function radio(numero) {
  return contenedor.querySelector(`input[aria-label="Marcar la opción ${numero} como correcta"]`);
}

async function marcar(numero) {
  await pulsar(radio(numero));
}

async function llenarFormulario({ enunciado, opciones, correcta }) {
  await escribir(campo('pregunta-enunciado'), enunciado);
  for (const [indice, texto] of opciones.entries()) {
    await escribir(campo(`pregunta-opcion-${indice}`), texto);
  }
  if (correcta) await marcar(correcta);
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

describe('EditorPreguntas: carga', () => {
  it('muestra el curso, la lección, la nota mínima y las preguntas con sus opciones', async () => {
    cargar();
    await montar();

    expect(obtenerMiCurso).toHaveBeenCalledWith('7');
    expect(obtenerMiLeccion).toHaveBeenCalledWith(22);
    expect(contenedor.textContent).toContain('React desde cero');
    expect(contenedor.textContent).toContain('Borrador');
    expect(contenedor.textContent).toContain('Repaso');
    expect(campo('nota-minima').value).toBe('70');
    expect(contenedor.textContent).toContain('Preguntas (2)');
    expect(tarjetas()).toHaveLength(2);
    expect(tarjetas()[0].textContent).toContain('¿Cuánto es 1 + 1?');
    expect(tarjetas()[0].querySelectorAll('ul li')).toHaveLength(3);
    expect(tarjetas()[1].textContent).toContain('La Paz');
  });

  it('muestra "Cargando…" mientras espera', async () => {
    obtenerMiCurso.mockReturnValue(new Promise(() => {}));
    obtenerMiLeccion.mockReturnValue(new Promise(() => {}));
    await montar();

    expect(contenedor.querySelector('[role="status"]').textContent).toBe('Cargando…');
  });

  it('un cuestionario sin preguntas muestra el vacío y el botón para crear', async () => {
    cargar({ leccion: leccionDe({ preguntas: [], totalPreguntas: 0 }) });
    await montar();

    expect(contenedor.textContent).toContain('Este cuestionario todavía no tiene preguntas');
    expect(contenedor.textContent).not.toContain('no podrán rendirlo');
    expect(tarjetas()).toHaveLength(0);

    await pulsar(boton('Agregar pregunta'));
    expect(contenedor.querySelector('form[aria-label="Nueva pregunta"]')).not.toBeNull();
  });

  it('en un curso publicado el vacío avisa que no se puede rendir', async () => {
    cargar({
      curso: cursoDe({ estado: 'publicado' }),
      leccion: leccionDe({ preguntas: [], totalPreguntas: 0 }),
    });
    await montar();

    expect(contenedor.textContent).toContain('los estudiantes no podrán rendirlo');
  });

  it('un error de carga muestra el mensaje y "Reintentar" vuelve a pedir', async () => {
    obtenerMiCurso.mockResolvedValue(cursoDe());
    obtenerMiLeccion.mockRejectedValueOnce(
      errorDeApi(500, { code: 'ERROR_INTERNO', message: 'Error interno' }),
    );
    obtenerMiLeccion.mockResolvedValueOnce(leccionDe());
    await montar();

    expect(alertas()[0]).toContain('Error interno');
    await pulsar(boton('Reintentar'));

    expect(alertas()).toHaveLength(0);
    expect(tarjetas()).toHaveLength(2);
  });

  it('403: otro instructor, sin formularios', async () => {
    obtenerMiCurso.mockResolvedValue(cursoDe());
    obtenerMiLeccion.mockRejectedValue(
      errorDeApi(403, { code: 'SIN_PERMISO', message: 'No tienes permiso' }),
    );
    await montar();

    expect(contenedor.querySelector('h1').textContent).toBe('Sin permiso');
    expect(boton('Agregar pregunta')).toBeUndefined();
  });

  it('404 de la lección o del curso: "no encontrada" con vuelta a mis cursos', async () => {
    obtenerMiCurso.mockResolvedValue(cursoDe());
    obtenerMiLeccion.mockRejectedValue(
      errorDeApi(404, { code: 'NO_ENCONTRADO', message: 'No existe' }),
    );
    await montar();

    expect(contenedor.querySelector('h1').textContent).toBe('Lección no encontrada');
    const salida = [...contenedor.querySelectorAll('a')].find(
      (a) => a.textContent === 'Ir a mis cursos',
    );
    expect(salida.getAttribute('href')).toBe('/instructor/cursos');
    expect(salida.className).toBe(BOTON_SECUNDARIO);
  });

  it('una lección que no es del curso se trata como no encontrada', async () => {
    cargar({ curso: cursoDe({ lecciones: [{ id: 99, titulo: 'Otra', tipo: 'cuestionario' }] }) });
    await montar();

    expect(contenedor.querySelector('h1').textContent).toBe('Lección no encontrada');
    expect(contenedor.querySelector('a[href="/instructor/cursos/7"]')).not.toBeNull();
  });

  it('una lección de contenido no tiene preguntas ni formularios', async () => {
    cargar({
      curso: cursoDe({
        lecciones: [{ id: 22, titulo: 'Intro', tipo: 'contenido', orden: 1 }],
      }),
      leccion: leccionDe({ tipo: 'contenido', preguntas: [] }),
    });
    await montar();

    expect(contenedor.querySelector('h1').textContent).toBe('Esta lección no es un cuestionario');
    expect(boton('Agregar pregunta')).toBeUndefined();
  });

  it('ids inválidos en la dirección no llaman a la API', async () => {
    await montar('/instructor/cursos/7/lecciones/abc/preguntas');
    expect(contenedor.querySelector('h1').textContent).toBe('Lección no encontrada');

    act(() => raiz.unmount());
    raiz = createRoot(contenedor);
    await montar('/instructor/cursos/0/lecciones/22/preguntas');
    expect(contenedor.querySelector('h1').textContent).toBe('Curso no encontrado');
    expect(obtenerMiCurso).not.toHaveBeenCalled();
    expect(obtenerMiLeccion).not.toHaveBeenCalled();
  });
});

describe('EditorPreguntas: crear', () => {
  it('pulsar el área alrededor del radio marca esa opción como correcta', async () => {
    cargar();
    await montar();
    await pulsar(boton('Agregar pregunta'));

    const area = radio(2).closest('label');
    expect(area).not.toBeNull();
    await pulsar(area);

    expect(radio(2).checked).toBe(true);
    expect(radio(1).checked).toBe(false);
  });

  it('manda enunciado, opciones recortadas y la correcta, y agrega la pregunta a la lista', async () => {
    cargar();
    crearPregunta.mockResolvedValue({
      id: 3,
      enunciado: '¿Color del cielo?',
      opciones: ['Azul', 'Rojo'],
    });
    await montar();

    await pulsar(boton('Agregar pregunta'));
    await llenarFormulario({
      enunciado: '  ¿Color del cielo?  ',
      opciones: [' Azul ', 'Rojo'],
      correcta: 1,
    });
    await pulsar(boton('Crear pregunta'));

    expect(crearPregunta).toHaveBeenCalledWith(22, {
      enunciado: '¿Color del cielo?',
      opciones: ['Azul', 'Rojo'],
      indiceCorrecto: 0,
    });
    expect(formularios()[0] ?? null).toBeNull();
    expect(contenedor.textContent).toContain('Pregunta creada.');
    expect(contenedor.textContent).toContain('Preguntas (3)');
    expect(tarjetas()[2].textContent).toContain('¿Color del cielo?');
  });

  it('manda la opción marcada aunque no sea la primera', async () => {
    cargar();
    crearPregunta.mockResolvedValue({ id: 3, enunciado: 'x', opciones: ['a', 'b', 'c'] });
    await montar();

    await pulsar(boton('Agregar pregunta'));
    await pulsar(boton('Agregar opción'));
    await llenarFormulario({ enunciado: 'x', opciones: ['a', 'b', 'c'], correcta: 3 });
    await pulsar(boton('Crear pregunta'));

    expect(crearPregunta.mock.calls[0][1].indiceCorrecto).toBe(2);
  });

  it('valida antes de enviar: enunciado, opciones y correcta obligatorios', async () => {
    cargar();
    await montar();

    await pulsar(boton('Agregar pregunta'));
    await pulsar(boton('Crear pregunta'));

    expect(crearPregunta).not.toHaveBeenCalled();
    expect(error('pregunta-enunciado')).toBe('Escribe el enunciado');
    expect(error('pregunta-opcion-0')).toBe('Escribe la opción');
    expect(error('pregunta-opcion-1')).toBe('Escribe la opción');
    expect(error('pregunta-correcta')).toBe('Marca cuál es la opción correcta');
    expect(campo('pregunta-enunciado').getAttribute('aria-invalid')).toBe('true');
  });

  it('sin marcar la correcta no envía aunque lo demás esté bien', async () => {
    cargar();
    await montar();

    await pulsar(boton('Agregar pregunta'));
    await llenarFormulario({ enunciado: 'x', opciones: ['a', 'b'] });
    await pulsar(boton('Crear pregunta'));

    expect(crearPregunta).not.toHaveBeenCalled();
    expect(error('pregunta-correcta')).toBe('Marca cuál es la opción correcta');
    expect(error('pregunta-enunciado')).toBeNull();
  });

  it('el mínimo es 2 opciones y el máximo 6', async () => {
    cargar();
    await montar();
    await pulsar(boton('Agregar pregunta'));

    expect(botonPorEtiqueta('Quitar la opción 1').disabled).toBe(true);
    expect(botonPorEtiqueta('Quitar la opción 2').disabled).toBe(true);

    for (let i = 0; i < 4; i += 1) await pulsar(boton('Agregar opción'));
    expect(contenedor.querySelectorAll('input[type="text"]')).toHaveLength(6);
    expect(boton('Agregar opción').disabled).toBe(true);
    expect(botonPorEtiqueta('Quitar la opción 1').disabled).toBe(false);

    await pulsar(botonPorEtiqueta('Quitar la opción 6'));
    expect(contenedor.querySelectorAll('input[type="text"]')).toHaveLength(5);
    expect(boton('Agregar opción').disabled).toBe(false);
  });

  it('quitar la opción marcada deja la correcta sin marcar; quitar una anterior la mantiene', async () => {
    cargar();
    await montar();
    await pulsar(boton('Agregar pregunta'));
    await pulsar(boton('Agregar opción'));
    await pulsar(boton('Agregar opción'));
    await llenarFormulario({ enunciado: 'x', opciones: ['a', 'b', 'c', 'd'], correcta: 4 });

    await pulsar(botonPorEtiqueta('Quitar la opción 1'));
    expect(radio(3).checked).toBe(true);
    expect(radio(1).checked).toBe(false);

    await pulsar(botonPorEtiqueta('Quitar la opción 3'));
    expect(contenedor.querySelectorAll('input[type="radio"]')).toHaveLength(2);
    expect(contenedor.querySelectorAll('input[type="radio"]:checked')).toHaveLength(0);
  });

  it('quitar la opción marcada en el medio no marca a la que ocupa su lugar', async () => {
    cargar();
    await montar();
    await pulsar(boton('Agregar pregunta'));
    await pulsar(boton('Agregar opción'));
    await pulsar(boton('Agregar opción'));
    await llenarFormulario({ enunciado: 'x', opciones: ['a', 'b', 'c', 'd'], correcta: 2 });

    await pulsar(botonPorEtiqueta('Quitar la opción 2'));

    expect(contenedor.querySelectorAll('input[type="radio"]')).toHaveLength(3);
    expect(contenedor.querySelectorAll('input[type="radio"]:checked')).toHaveLength(0);
  });

  it('un 400 de la API pinta cada error en su campo, también en las opciones', async () => {
    cargar();
    crearPregunta.mockRejectedValue(
      errorDeApi(400, {
        code: 'VALIDACION',
        message: 'Datos inválidos',
        details: [
          { campo: 'enunciado', mensaje: 'Demasiado largo' },
          { campo: 'opciones.1', mensaje: 'Opción inválida' },
          { campo: 'indiceCorrecto', mensaje: 'Posición inválida' },
        ],
      }),
    );
    await montar();

    await pulsar(boton('Agregar pregunta'));
    await llenarFormulario({ enunciado: 'x', opciones: ['a', 'b'], correcta: 1 });
    await pulsar(boton('Crear pregunta'));

    expect(error('pregunta-enunciado')).toBe('Demasiado largo');
    expect(error('pregunta-opcion-1')).toBe('Opción inválida');
    expect(error('pregunta-correcta')).toBe('Posición inválida');
    expect(alertas()).toHaveLength(0);
    expect(formularios()[0] ?? null).not.toBeNull();
  });

  it('un 400 sobre campos que el formulario no tiene los muestra en el mensaje general', async () => {
    cargar();
    crearPregunta.mockRejectedValue(
      errorDeApi(400, {
        code: 'VALIDACION',
        message: 'Datos inválidos',
        details: [
          { campo: 'puntaje', mensaje: 'Campo no permitido' },
          { campo: 'opciones.2', mensaje: 'Opción inválida' },
          { campo: 'opciones.5', mensaje: 'Sobra esta opción' },
        ],
      }),
    );
    await montar();

    await pulsar(boton('Agregar pregunta'));
    await pulsar(boton('Agregar opción'));
    await llenarFormulario({ enunciado: 'x', opciones: ['a', 'b', 'c'], correcta: 1 });
    await pulsar(boton('Crear pregunta'));

    expect(alertas()).toEqual(['puntaje: Campo no permitido; opciones.5: Sobra esta opción']);
    expect(error('pregunta-opcion-2')).toBe('Opción inválida');
  });

  it('un 422 CURSO_CON_AVANCE se muestra en el formulario sin cerrarlo', async () => {
    cargar();
    crearPregunta.mockRejectedValue(
      errorDeApi(422, {
        code: 'CURSO_CON_AVANCE',
        message: 'Este cuestionario ya fue rendido: no se pueden cambiar sus preguntas',
        details: null,
      }),
    );
    await montar();

    await pulsar(boton('Agregar pregunta'));
    await llenarFormulario({ enunciado: 'x', opciones: ['a', 'b'], correcta: 1 });
    await pulsar(boton('Crear pregunta'));

    expect(alertas()).toEqual([
      'Este cuestionario ya fue rendido: no se pueden cambiar sus preguntas',
    ]);
    expect(formularios()[0] ?? null).not.toBeNull();
    expect(tarjetas()).toHaveLength(2);
  });

  it('un 422 LECCION_NO_ES_CUESTIONARIO se muestra con el mensaje de la API', async () => {
    cargar();
    crearPregunta.mockRejectedValue(
      errorDeApi(422, {
        code: 'LECCION_NO_ES_CUESTIONARIO',
        message: 'Solo un cuestionario tiene preguntas',
        details: null,
      }),
    );
    await montar();

    await pulsar(boton('Agregar pregunta'));
    await llenarFormulario({ enunciado: 'x', opciones: ['a', 'b'], correcta: 1 });
    await pulsar(boton('Crear pregunta'));

    expect(alertas()).toEqual(['Solo un cuestionario tiene preguntas']);
  });

  it('cancelar cierra el formulario sin llamar a la API', async () => {
    cargar();
    await montar();

    await pulsar(boton('Agregar pregunta'));
    await pulsar(boton('Cancelar'));

    expect(formularios()[0] ?? null).toBeNull();
    expect(crearPregunta).not.toHaveBeenCalled();
  });
});

describe('EditorPreguntas: editar', () => {
  it('precarga enunciado y opciones, avisa que la correcta no se muestra y exige marcarla', async () => {
    cargar();
    await montar();

    await pulsar(botonPorEtiqueta('Editar la pregunta 1'));

    expect(campo('pregunta-enunciado').value).toBe('¿Cuánto es 1 + 1?');
    expect(campo('pregunta-opcion-2').value).toBe('3');
    expect(contenedor.textContent).toContain(
      'Por seguridad no mostramos cuál es la respuesta correcta',
    );
    expect(contenedor.querySelectorAll('input[type="radio"]:checked')).toHaveLength(0);

    await pulsar(boton('Guardar pregunta'));
    expect(actualizarPregunta).not.toHaveBeenCalled();
    expect(error('pregunta-correcta')).toBe('Marca cuál es la opción correcta');
  });

  it('guarda la pregunta editada y reemplaza la tarjeta', async () => {
    cargar();
    actualizarPregunta.mockResolvedValue({
      id: 1,
      enunciado: '¿1 + 2?',
      opciones: ['1', '3', '5'],
    });
    await montar();

    await pulsar(botonPorEtiqueta('Editar la pregunta 1'));
    await escribir(campo('pregunta-enunciado'), '¿1 + 2?');
    await escribir(campo('pregunta-opcion-1'), '3');
    await escribir(campo('pregunta-opcion-2'), '5');
    await marcar(2);
    await pulsar(boton('Guardar pregunta'));

    expect(actualizarPregunta).toHaveBeenCalledWith(1, {
      enunciado: '¿1 + 2?',
      opciones: ['1', '3', '5'],
      indiceCorrecto: 1,
    });
    expect(formularios()[0] ?? null).toBeNull();
    expect(contenedor.textContent).toContain('Pregunta guardada.');
    expect(tarjetas()[0].textContent).toContain('¿1 + 2?');
    expect(tarjetas()).toHaveLength(2);
  });

  it('un 404 al guardar (la pregunta ya no existe) se muestra en el formulario', async () => {
    cargar();
    actualizarPregunta.mockRejectedValue(
      errorDeApi(404, { code: 'NO_ENCONTRADO', message: 'La pregunta no existe', details: null }),
    );
    await montar();

    await pulsar(botonPorEtiqueta('Editar la pregunta 2'));
    await marcar(1);
    await pulsar(boton('Guardar pregunta'));

    expect(alertas()).toEqual(['La pregunta no existe']);
  });

  it('abrir otra pregunta cierra el formulario anterior', async () => {
    cargar();
    await montar();

    await pulsar(botonPorEtiqueta('Editar la pregunta 1'));
    await pulsar(botonPorEtiqueta('Editar la pregunta 2'));

    expect(formularios()).toHaveLength(1);
    expect(campo('pregunta-enunciado').value).toBe('¿Capital de Bolivia?');
  });
});

describe('EditorPreguntas: borrar', () => {
  it('pide confirmación; cancelar no borra', async () => {
    cargar();
    await montar();

    await pulsar(botonPorEtiqueta('Borrar la pregunta 1'));
    expect(contenedor.textContent).toContain('¿Borrar esta pregunta?');
    await pulsar(boton('Cancelar'));

    expect(eliminarPregunta).not.toHaveBeenCalled();
    expect(contenedor.textContent).not.toContain('¿Borrar esta pregunta?');
    expect(tarjetas()).toHaveLength(2);
  });

  it('confirmar borra la pregunta y la quita de la lista', async () => {
    cargar();
    eliminarPregunta.mockResolvedValue('');
    await montar();

    await pulsar(botonPorEtiqueta('Borrar la pregunta 1'));
    await pulsar(boton('Sí, borrar pregunta'));

    expect(eliminarPregunta).toHaveBeenCalledWith(1);
    expect(contenedor.textContent).toContain('Pregunta borrada.');
    expect(contenedor.textContent).toContain('Preguntas (1)');
    expect(tarjetas()).toHaveLength(1);
    expect(tarjetas()[0].textContent).toContain('Capital de Bolivia');
  });

  it('borrar la última pregunta de un curso publicado muestra el 422 y la deja en la lista', async () => {
    cargar({
      curso: cursoDe({ estado: 'publicado' }),
      leccion: leccionDe({ preguntas: [PREGUNTA_1], totalPreguntas: 1 }),
    });
    eliminarPregunta.mockRejectedValue(
      errorDeApi(422, {
        code: 'CUESTIONARIO_SIN_PREGUNTAS',
        message: 'La lección «Repaso» no tiene preguntas',
        details: null,
      }),
    );
    await montar();

    await pulsar(botonPorEtiqueta('Borrar la pregunta 1'));
    await pulsar(boton('Sí, borrar pregunta'));

    expect(alertas()).toEqual(['La lección «Repaso» no tiene preguntas']);
    expect(tarjetas()).toHaveLength(1);
    expect(boton('Sí, borrar pregunta')).toBeDefined();
  });

  it('un 422 CURSO_CON_AVANCE al borrar (alguien rindió mientras tanto) se muestra', async () => {
    cargar();
    eliminarPregunta.mockRejectedValue(
      errorDeApi(422, {
        code: 'CURSO_CON_AVANCE',
        message: 'Este cuestionario ya fue rendido: no se pueden cambiar sus preguntas',
        details: null,
      }),
    );
    await montar();

    await pulsar(botonPorEtiqueta('Borrar la pregunta 2'));
    await pulsar(boton('Sí, borrar pregunta'));

    expect(alertas()).toEqual([
      'Este cuestionario ya fue rendido: no se pueden cambiar sus preguntas',
    ]);
    expect(tarjetas()).toHaveLength(2);
  });

  it('un 403 al borrar se muestra con el mensaje de la API', async () => {
    cargar();
    eliminarPregunta.mockRejectedValue(
      errorDeApi(403, { code: 'SIN_PERMISO', message: 'No tienes permiso', details: null }),
    );
    await montar();

    await pulsar(botonPorEtiqueta('Borrar la pregunta 1'));
    await pulsar(boton('Sí, borrar pregunta'));

    expect(alertas()).toEqual(['No tienes permiso']);
  });
});

describe('EditorPreguntas: nota mínima', () => {
  it('guarda la nota con tipo, título actual y nota, y lo confirma', async () => {
    cargar();
    actualizarLeccion.mockResolvedValue(leccionDe({ notaMinima: 85 }));
    await montar();

    await escribir(campo('nota-minima'), '85');
    await pulsar(boton('Guardar nota'));

    expect(actualizarLeccion).toHaveBeenCalledWith(22, {
      tipo: 'cuestionario',
      titulo: 'Repaso',
      notaMinima: 85,
    });
    expect(contenedor.textContent).toContain('Nota mínima guardada.');
  });

  it('nunca queda vacía: pide un entero de 0 a 100', async () => {
    cargar();
    await montar();

    for (const valor of ['', '101', '-1', '70.5']) {
      await escribir(campo('nota-minima'), valor);
      await pulsar(boton('Guardar nota'));
      expect(error('nota-minima')).toBe('La nota mínima es un número entero de 0 a 100');
    }
    expect(actualizarLeccion).not.toHaveBeenCalled();
  });

  it('acepta 0 y 100', async () => {
    cargar();
    actualizarLeccion.mockResolvedValue(leccionDe());
    await montar();

    await escribir(campo('nota-minima'), '0');
    await pulsar(boton('Guardar nota'));
    await escribir(campo('nota-minima'), '100');
    await pulsar(boton('Guardar nota'));

    expect(actualizarLeccion.mock.calls.map(([, cuerpo]) => cuerpo.notaMinima)).toEqual([0, 100]);
  });

  it('un 422 CURSO_CON_AVANCE al guardar la nota se muestra', async () => {
    cargar();
    actualizarLeccion.mockRejectedValue(
      errorDeApi(422, {
        code: 'CURSO_CON_AVANCE',
        message: 'Este cuestionario ya fue rendido: no se puede cambiar su nota mínima',
        details: null,
      }),
    );
    await montar();

    await escribir(campo('nota-minima'), '50');
    await pulsar(boton('Guardar nota'));

    expect(alertas()).toEqual([
      'Este cuestionario ya fue rendido: no se puede cambiar su nota mínima',
    ]);
    expect(contenedor.textContent).not.toContain('Nota mínima guardada.');
  });

  it('un 400 con details pinta el error bajo el campo', async () => {
    cargar();
    actualizarLeccion.mockRejectedValue(
      errorDeApi(400, {
        code: 'VALIDACION',
        message: 'Datos inválidos',
        details: [{ campo: 'notaMinima', mensaje: 'Fuera de rango' }],
      }),
    );
    await montar();

    await pulsar(boton('Guardar nota'));

    expect(error('nota-minima')).toBe('Fuera de rango');
  });
});

describe('EditorPreguntas: cuestionario ya rendido', () => {
  beforeEach(() => {
    cargar({ leccion: leccionDe({ rendida: true }) });
  });

  it('avisa el motivo y deshabilita agregar, editar, borrar y la nota', async () => {
    await montar();

    expect(contenedor.textContent).toContain('Hay estudiantes que ya rindieron este cuestionario');
    expect(boton('Agregar pregunta').disabled).toBe(true);
    expect(botonPorEtiqueta('Editar la pregunta 1').disabled).toBe(true);
    expect(botonPorEtiqueta('Borrar la pregunta 1').disabled).toBe(true);
    expect(botonPorEtiqueta('Editar la pregunta 1').getAttribute('aria-describedby')).toBe(
      'motivo-cuestionario-rendido',
    );
    expect(campo('nota-minima').readOnly).toBe(true);
    expect(boton('Guardar nota').disabled).toBe(true);
  });

  it('sigue mostrando las preguntas', async () => {
    await montar();

    expect(tarjetas()).toHaveLength(2);
  });
});

describe('EditorPreguntas: sin rendir', () => {
  it('no muestra el aviso y deja todo habilitado', async () => {
    cargar();
    await montar();

    expect(contenedor.textContent).not.toContain('ya rindieron');
    expect(boton('Agregar pregunta').disabled).toBe(false);
    expect(botonPorEtiqueta('Editar la pregunta 1').disabled).toBe(false);
    expect(campo('nota-minima').readOnly).toBe(false);
  });
});
