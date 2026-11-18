// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pulsar } from '../pruebas/dom.js';
import { listarMisInscripciones } from '../services/inscripciones.js';
import MisCursos from './MisCursos.jsx';

vi.mock('../services/inscripciones.js', () => ({ listarMisInscripciones: vi.fn() }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let raiz;
let contenedor;

function inscripcionDePrueba({ curso = {}, ...cambios } = {}) {
  return {
    id: 12,
    fechaInscripcion: '2026-11-15T14:00:00.000Z',
    completado: false,
    porcentaje: 40,
    curso: {
      id: 3,
      titulo: 'Node desde cero',
      categoria: 'programacion',
      nivel: 'basico',
      estado: 'publicado',
      totalLecciones: 5,
      ...curso,
    },
    ...cambios,
  };
}

function paginaDe(inscripciones, meta = {}) {
  return {
    data: inscripciones,
    meta: {
      page: 1,
      limit: 10,
      total: inscripciones.length,
      totalPages: inscripciones.length > 0 ? 1 : 0,
      ...meta,
    },
  };
}

async function montar(rutaInicial = '/mis-cursos') {
  const router = createMemoryRouter(
    [
      { path: '/mis-cursos', element: <MisCursos /> },
      { path: '/cursos', element: <p>Catálogo</p> },
      { path: '/cursos/:id', element: <p>Detalle</p> },
    ],
    { initialEntries: [rutaInicial] },
  );
  await act(async () => {
    raiz.render(<RouterProvider router={router} />);
  });
  return router;
}

const boton = (texto) =>
  [...contenedor.querySelectorAll('button')].find((b) => b.textContent === texto);
const tarjetas = () => [...contenedor.querySelectorAll('ul > li')];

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

describe('Mis cursos', () => {
  it('mientras carga muestra el aviso de carga', async () => {
    listarMisInscripciones.mockReturnValue(new Promise(() => {}));
    await montar();

    expect(contenedor.querySelector('[role="status"]').textContent).toContain('Cargando');
    expect(contenedor.querySelector('ul')).toBeNull();
  });

  it('pide la primera página', async () => {
    listarMisInscripciones.mockResolvedValue(paginaDe([]));
    await montar();

    expect(listarMisInscripciones).toHaveBeenCalledWith({ page: 1, limit: 10 });
  });

  it('sin inscripciones muestra el vacío con una salida al catálogo', async () => {
    listarMisInscripciones.mockResolvedValue(paginaDe([]));
    await montar();

    expect(contenedor.textContent).toContain('Todavía no te inscribiste en ningún curso');
    expect(contenedor.querySelector('a').getAttribute('href')).toBe('/cursos');
    expect(contenedor.querySelector('ul')).toBeNull();
    expect(contenedor.querySelector('p[role]')).toBeNull();
  });

  it('con datos muestra cada curso con su total de lecciones, porcentaje, barra y enlace al detalle', async () => {
    listarMisInscripciones.mockResolvedValue(
      paginaDe([
        inscripcionDePrueba(),
        inscripcionDePrueba({
          id: 13,
          porcentaje: 0,
          curso: { id: 4, titulo: 'Figma básico', categoria: 'diseno', totalLecciones: 1 },
        }),
      ]),
    );
    await montar();

    expect(contenedor.textContent).toContain('2 cursos inscritos');
    const [primera, segunda] = tarjetas();
    expect(primera.textContent).toContain('Node desde cero');
    expect(primera.textContent).toContain('Programación · Básico');
    expect(primera.textContent).toContain('5 lecciones · 40 %');
    expect(primera.querySelector('[role="progressbar"]').getAttribute('aria-valuenow')).toBe('40');
    expect(primera.querySelector('a').textContent).toBe('Continuar');
    expect(primera.querySelector('a').getAttribute('href')).toBe('/cursos/3');
    expect(segunda.textContent).toContain('1 lección · 0 %');
    expect(segunda.querySelector('a').textContent).toBe('Empezar');
    expect(segunda.querySelector('a').getAttribute('href')).toBe('/cursos/4');
  });

  it('un curso terminado se marca "Completado" y ofrece "Repasar"', async () => {
    listarMisInscripciones.mockResolvedValue(
      paginaDe([inscripcionDePrueba({ porcentaje: 100, completado: true })]),
    );
    await montar();

    const [tarjeta] = tarjetas();
    expect(tarjeta.textContent).toContain('Completado');
    expect(tarjeta.querySelector('a').textContent).toBe('Repasar');
    expect(tarjeta.querySelector('[role="progressbar"]').getAttribute('aria-valuenow')).toBe('100');
  });

  it('un curso archivado en el que ya estaba inscrito se ve con su estado y sigue enlazado', async () => {
    listarMisInscripciones.mockResolvedValue(
      paginaDe([inscripcionDePrueba({ curso: { estado: 'archivado' } })]),
    );
    await montar();

    const [tarjeta] = tarjetas();
    expect(tarjeta.textContent).toContain('Archivado');
    expect(tarjeta.querySelector('a').getAttribute('href')).toBe('/cursos/3');
  });

  it('un curso sin lecciones muestra 0 lecciones y 0 %', async () => {
    listarMisInscripciones.mockResolvedValue(
      paginaDe([inscripcionDePrueba({ porcentaje: 0, curso: { totalLecciones: 0 } })]),
    );
    await montar();

    expect(tarjetas()[0].textContent).toContain('0 lecciones · 0 %');
  });

  it('con varias páginas muestra la paginación y Siguiente pide la página 2', async () => {
    listarMisInscripciones.mockResolvedValue(
      paginaDe([inscripcionDePrueba()], { total: 14, totalPages: 2 }),
    );
    const router = await montar();
    expect(contenedor.textContent).toContain('Página 1 de 2');

    await pulsar(boton('Siguiente'));

    expect(listarMisInscripciones).toHaveBeenLastCalledWith({ page: 2, limit: 10 });
    expect(router.state.location.search).toBe('?page=2');
  });

  it('una página que ya no existe no dice que no hay cursos', async () => {
    listarMisInscripciones.mockResolvedValue(paginaDe([], { page: 5, total: 3, totalPages: 1 }));
    await montar('/mis-cursos?page=5');

    expect(contenedor.textContent).toContain('No hay cursos en esta página');
    expect(contenedor.textContent).not.toContain('Todavía no te inscribiste');
  });

  it('un error muestra el mensaje de la API y Reintentar vuelve a pedir', async () => {
    listarMisInscripciones.mockRejectedValueOnce({
      response: { status: 500, data: { error: { code: 'ERROR_INTERNO', message: 'Algo falló' } } },
    });
    listarMisInscripciones.mockResolvedValueOnce(paginaDe([inscripcionDePrueba()]));
    await montar();

    expect(contenedor.querySelector('[role="alert"]').textContent).toContain('Algo falló');

    await pulsar(boton('Reintentar'));

    expect(listarMisInscripciones).toHaveBeenCalledTimes(2);
    expect(contenedor.querySelector('[role="alert"]')).toBeNull();
    expect(contenedor.textContent).toContain('Node desde cero');
  });
});
