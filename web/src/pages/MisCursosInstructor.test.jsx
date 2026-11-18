// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listarMisCursos } from '../services/cursosInstructor.js';
import MisCursosInstructor from './MisCursosInstructor.jsx';

vi.mock('../services/cursosInstructor.js', () => ({ listarMisCursos: vi.fn() }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let raiz;
let contenedor;

function cursoDePrueba(cambios = {}) {
  return {
    id: 7,
    titulo: 'React desde cero',
    descripcion: null,
    categoria: 'programacion',
    nivel: 'basico',
    estado: 'borrador',
    creadoEn: '2026-11-12T14:00:00.000Z',
    totalLecciones: 3,
    totalInscritos: 1,
    ...cambios,
  };
}

function paginaDe(cursos, meta = {}) {
  return {
    data: cursos,
    meta: {
      page: 1,
      limit: 10,
      total: cursos.length,
      totalPages: cursos.length > 0 ? 1 : 0,
      ...meta,
    },
  };
}

async function montar(rutaInicial = '/instructor/cursos') {
  const router = createMemoryRouter(
    [
      { path: '/instructor/cursos', element: <MisCursosInstructor /> },
      { path: '/instructor/cursos/nuevo', element: <p>Nuevo</p> },
      { path: '/instructor/cursos/:id', element: <p>Editor</p> },
    ],
    { initialEntries: [rutaInicial] },
  );
  await act(async () => {
    raiz.render(<RouterProvider router={router} />);
  });
  return router;
}

function boton(texto) {
  return [...contenedor.querySelectorAll('button')].find((b) => b.textContent === texto);
}

function enlace(texto) {
  return [...contenedor.querySelectorAll('a')].find((a) => a.textContent === texto);
}

async function pulsar(elemento) {
  await act(async () => {
    elemento.click();
  });
}

async function elegirEstado(valor) {
  const select = contenedor.querySelector('select');
  await act(async () => {
    select.value = valor;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

function ultimaLlamada() {
  return listarMisCursos.mock.calls.at(-1)[0];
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

describe('MisCursosInstructor', () => {
  it('mientras carga muestra el aviso de carga', async () => {
    listarMisCursos.mockReturnValue(new Promise(() => {}));
    await montar();

    expect(contenedor.querySelector('[role="status"]').textContent).toContain('Cargando');
    expect(contenedor.querySelector('ul')).toBeNull();
  });

  it('pide la primera página sin filtro', async () => {
    listarMisCursos.mockResolvedValue(paginaDe([]));
    await montar();

    expect(listarMisCursos).toHaveBeenCalledTimes(1);
    expect(ultimaLlamada()).toEqual({ page: 1, limit: 10, estado: undefined });
  });

  it('un error muestra el mensaje de la API y Reintentar vuelve a pedir', async () => {
    listarMisCursos.mockRejectedValueOnce({
      response: { status: 500, data: { error: { code: 'ERROR_INTERNO', message: 'Algo falló' } } },
    });
    listarMisCursos.mockResolvedValueOnce(paginaDe([cursoDePrueba()]));
    await montar();

    expect(contenedor.querySelector('[role="alert"]').textContent).toContain('Algo falló');

    await pulsar(boton('Reintentar'));

    expect(listarMisCursos).toHaveBeenCalledTimes(2);
    expect(contenedor.querySelector('[role="alert"]')).toBeNull();
    expect(contenedor.textContent).toContain('React desde cero');
  });

  it('sin cursos muestra el vacío y deja crear uno', async () => {
    listarMisCursos.mockResolvedValue(paginaDe([]));
    await montar();

    expect(contenedor.textContent).toContain('Todavía no creaste cursos');
    expect(enlace('Nuevo curso').getAttribute('href')).toBe('/instructor/cursos/nuevo');
  });

  it('lista cada curso con su estado, categoría, nivel, lecciones, inscritos y enlace al editor', async () => {
    listarMisCursos.mockResolvedValue(
      paginaDe([
        cursoDePrueba(),
        cursoDePrueba({
          id: 8,
          titulo: 'Figma básico',
          categoria: 'diseno',
          nivel: 'avanzado',
          estado: 'publicado',
          totalLecciones: 1,
          totalInscritos: 4,
        }),
      ]),
    );
    await montar();

    const items = [...contenedor.querySelectorAll('li')];
    expect(items).toHaveLength(2);
    expect(items[0].textContent).toContain('React desde cero');
    expect(items[0].textContent).toContain('Borrador');
    expect(items[0].textContent).toContain('Programación');
    expect(items[0].textContent).toContain('Básico');
    expect(items[0].textContent).toContain('3 lecciones');
    expect(items[0].textContent).toContain('1 inscrito');
    expect(items[0].querySelector('a').getAttribute('href')).toBe('/instructor/cursos/7');
    expect(items[1].textContent).toContain('Publicado');
    expect(items[1].textContent).toContain('Diseño');
    expect(items[1].textContent).toContain('Avanzado');
    expect(items[1].textContent).toContain('1 lección');
    expect(items[1].textContent).toContain('4 inscritos');
    expect(items[1].querySelector('a').getAttribute('href')).toBe('/instructor/cursos/8');
  });

  it('cada curso tiene un enlace a su panel', async () => {
    listarMisCursos.mockResolvedValue(
      paginaDe([cursoDePrueba(), cursoDePrueba({ id: 8, titulo: 'Figma básico' })]),
    );
    await montar();

    const items = [...contenedor.querySelectorAll('li')];
    const panel = (item) => [...item.querySelectorAll('a')].find((a) => a.textContent === 'Panel');
    expect(panel(items[0]).getAttribute('href')).toBe('/instructor/cursos/7/panel');
    expect(panel(items[0]).getAttribute('aria-label')).toBe('Panel de React desde cero');
    expect(panel(items[1]).getAttribute('href')).toBe('/instructor/cursos/8/panel');
  });

  it('filtrar por estado pide ese estado, vuelve a la página 1 y lo deja en la URL', async () => {
    listarMisCursos.mockResolvedValue(paginaDe([cursoDePrueba()], { page: 2, totalPages: 3 }));
    const router = await montar('/instructor/cursos?page=2');
    expect(ultimaLlamada()).toEqual({ page: 2, limit: 10, estado: undefined });

    await elegirEstado('publicado');

    expect(ultimaLlamada()).toEqual({ page: 1, limit: 10, estado: 'publicado' });
    expect(router.state.location.search).toBe('?estado=publicado');
  });

  it('volver a "Todos" quita el filtro', async () => {
    listarMisCursos.mockResolvedValue(paginaDe([cursoDePrueba()]));
    const router = await montar('/instructor/cursos?estado=archivado');
    expect(ultimaLlamada().estado).toBe('archivado');

    await elegirEstado('');

    expect(ultimaLlamada()).toEqual({ page: 1, limit: 10, estado: undefined });
    expect(router.state.location.search).toBe('');
  });

  it('con un filtro sin resultados no dice que no hay cursos', async () => {
    listarMisCursos.mockResolvedValue(paginaDe([]));
    await montar('/instructor/cursos?estado=archivado');

    expect(contenedor.textContent).not.toContain('Todavía no creaste cursos');
    expect(contenedor.textContent).toContain('No tienes cursos archivados');
  });

  it('pagina con anterior y siguiente según meta y conserva el filtro', async () => {
    listarMisCursos.mockImplementation(async ({ page }) =>
      paginaDe([cursoDePrueba({ id: page })], { page, total: 25, totalPages: 3 }),
    );
    const router = await montar('/instructor/cursos?estado=borrador');

    expect(contenedor.textContent).toContain('Página 1 de 3');
    expect(boton('Anterior').disabled).toBe(true);

    await pulsar(boton('Siguiente'));
    expect(ultimaLlamada()).toEqual({ page: 2, limit: 10, estado: 'borrador' });
    expect(new URLSearchParams(router.state.location.search).get('page')).toBe('2');
    expect(contenedor.textContent).toContain('Página 2 de 3');
    expect(boton('Anterior').disabled).toBe(false);

    await pulsar(boton('Siguiente'));
    expect(boton('Siguiente').disabled).toBe(true);

    await pulsar(boton('Anterior'));
    expect(ultimaLlamada()).toEqual({ page: 2, limit: 10, estado: 'borrador' });
  });

  it('con una sola página no muestra la paginación', async () => {
    listarMisCursos.mockResolvedValue(paginaDe([cursoDePrueba()]));
    await montar();

    expect(contenedor.querySelectorAll('li')).toHaveLength(1);
    expect(boton('Siguiente')).toBeUndefined();
    expect(boton('Anterior')).toBeUndefined();
  });

  it('una página o un estado inválidos en la URL se ignoran', async () => {
    listarMisCursos.mockResolvedValue(paginaDe([]));
    await montar('/instructor/cursos?page=abc&estado=eliminado');

    expect(ultimaLlamada()).toEqual({ page: 1, limit: 10, estado: undefined });
  });
});
