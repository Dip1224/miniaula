// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { escribir, esperar, pulsar } from '../pruebas/dom.js';
import { listarCursos } from '../services/catalogo.js';
import Catalogo from './Catalogo.jsx';

vi.mock('../services/catalogo.js', () => ({ listarCursos: vi.fn() }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let raiz;
let contenedor;

function cursoDePrueba(cambios = {}) {
  return {
    id: 7,
    titulo: 'React desde cero',
    descripcion: 'Aprende React paso a paso.',
    categoria: 'programacion',
    nivel: 'basico',
    estado: 'publicado',
    creadoEn: '2026-11-12T14:00:00.000Z',
    totalLecciones: 3,
    ...cambios,
  };
}

function paginaDe(cursos, meta = {}) {
  return {
    data: cursos,
    meta: {
      page: 1,
      limit: 9,
      total: cursos.length,
      totalPages: cursos.length > 0 ? 1 : 0,
      ...meta,
    },
  };
}

// Una promesa que se resuelve o rechaza a mano, para controlar en qué orden llegan las respuestas.
function diferida() {
  const control = {};
  control.promesa = new Promise((resolver, rechazar) => {
    control.resolver = resolver;
    control.rechazar = rechazar;
  });
  return control;
}

async function montar(rutaInicial = '/cursos') {
  const router = createMemoryRouter(
    [
      { path: '/cursos', element: <Catalogo /> },
      { path: '/cursos/:id', element: <p>Detalle</p> },
    ],
    { initialEntries: [rutaInicial] },
  );
  await act(async () => {
    raiz.render(<RouterProvider router={router} />);
  });
  return router;
}

const campoBusqueda = () => contenedor.querySelector('input[type="search"]');
const botonBuscar = () => contenedor.querySelector('button[type="submit"]');
const filtro = (texto) =>
  [...contenedor.querySelectorAll('[role="group"] button')].find((b) => b.textContent === texto);
const titulos = () => [...contenedor.querySelectorAll('li h2')].map((h) => h.textContent);
const ultimaLlamada = () => listarCursos.mock.calls.at(-1)[0];

async function buscar(texto) {
  await escribir(campoBusqueda(), texto);
  await pulsar(botonBuscar());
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

describe('Catálogo', () => {
  it('mientras carga muestra el aviso de carga', async () => {
    listarCursos.mockReturnValue(new Promise(() => {}));
    await montar();

    expect(contenedor.querySelector('[role="status"]').textContent).toContain('Cargando');
    expect(contenedor.querySelector('ul')).toBeNull();
  });

  it('pide la primera página sin búsqueda ni categoría', async () => {
    listarCursos.mockResolvedValue(paginaDe([]));
    await montar();

    expect(listarCursos).toHaveBeenCalledTimes(1);
    expect(ultimaLlamada()).toEqual({ page: 1, limit: 9, categoria: undefined, q: undefined });
  });

  it('lista cada curso con categoría, nivel, lecciones y enlace al detalle, sin instructor', async () => {
    listarCursos.mockResolvedValue(
      paginaDe([
        cursoDePrueba(),
        cursoDePrueba({ id: 8, titulo: 'Figma', categoria: 'diseno', totalLecciones: 1 }),
      ]),
    );
    await montar();

    const items = [...contenedor.querySelectorAll('li')];
    expect(items).toHaveLength(2);
    expect(items[0].textContent).toContain('React desde cero');
    expect(items[0].textContent).toContain('Programación · Básico');
    expect(items[0].textContent).toContain('3 lecciones');
    expect(items[0].querySelector('a').getAttribute('href')).toBe('/cursos/7');
    expect(items[1].textContent).toContain('Diseño');
    expect(items[1].textContent).toContain('1 lección');
  });

  it('la tarjeta puede encogerse aunque la descripción tenga una palabra muy larga', async () => {
    listarCursos.mockResolvedValue(paginaDe([cursoDePrueba({ descripcion: 'a'.repeat(210) })]));
    await montar();

    expect(contenedor.querySelector('li').classList).toContain('min-w-0');
  });

  it('ofrece "Todas" y las cinco categorías, con "Todas" activa al principio', async () => {
    listarCursos.mockResolvedValue(paginaDe([]));
    await montar();

    const botones = [...contenedor.querySelectorAll('[role="group"] button')];
    expect(botones.map((b) => b.textContent)).toEqual([
      'Todas',
      'Programación',
      'Diseño',
      'Idiomas',
      'Negocios',
      'Otros',
    ]);
    expect(filtro('Todas').getAttribute('aria-pressed')).toBe('true');
    expect(filtro('Diseño').getAttribute('aria-pressed')).toBe('false');
  });

  it('buscar pide ese texto, vuelve a la página 1 y lo deja en la URL', async () => {
    listarCursos.mockResolvedValue(paginaDe([cursoDePrueba()], { page: 2, totalPages: 3 }));
    const router = await montar('/cursos?page=2');
    expect(ultimaLlamada().page).toBe(2);

    await buscar('  node  ');

    expect(ultimaLlamada()).toEqual({ page: 1, limit: 9, categoria: undefined, q: 'node' });
    expect(router.state.location.search).toBe('?q=node');
  });

  it('la búsqueda vacía quita el parámetro', async () => {
    listarCursos.mockResolvedValue(paginaDe([cursoDePrueba()]));
    const router = await montar('/cursos?q=node');
    expect(campoBusqueda().value).toBe('node');

    await buscar('   ');

    expect(ultimaLlamada().q).toBeUndefined();
    expect(router.state.location.search).toBe('');
  });

  it('elegir una categoría la pide junto con la búsqueda y vuelve a la página 1', async () => {
    listarCursos.mockResolvedValue(paginaDe([cursoDePrueba()], { page: 2, totalPages: 3 }));
    const router = await montar('/cursos?q=node&page=2');

    await pulsar(filtro('Diseño'));

    expect(ultimaLlamada()).toEqual({ page: 1, limit: 9, categoria: 'diseno', q: 'node' });
    expect(router.state.location.search).toBe('?q=node&categoria=diseno');
    expect(filtro('Diseño').getAttribute('aria-pressed')).toBe('true');

    await pulsar(filtro('Todas'));

    expect(ultimaLlamada()).toEqual({ page: 1, limit: 9, categoria: undefined, q: 'node' });
  });

  it('ignora una categoría inválida de la URL', async () => {
    listarCursos.mockResolvedValue(paginaDe([]));
    await montar('/cursos?categoria=hackeo');

    expect(ultimaLlamada().categoria).toBeUndefined();
  });

  it('una respuesta tardía de una búsqueda anterior no pisa la actual', async () => {
    const inicial = diferida();
    const primera = diferida();
    const segunda = diferida();
    listarCursos
      .mockReturnValueOnce(inicial.promesa)
      .mockReturnValueOnce(primera.promesa)
      .mockReturnValueOnce(segunda.promesa);
    await montar();

    await buscar('node');
    await buscar('react');
    expect(listarCursos).toHaveBeenCalledTimes(3);

    await act(async () => {
      segunda.resolver(paginaDe([cursoDePrueba({ titulo: 'React desde cero' })]));
    });
    await act(async () => {
      primera.resolver(paginaDe([cursoDePrueba({ id: 9, titulo: 'Node.js desde cero' })]));
      inicial.resolver(paginaDe([cursoDePrueba({ id: 10, titulo: 'Curso sin filtro' })]));
    });
    await esperar();

    expect(titulos()).toEqual(['React desde cero']);
  });

  it('una respuesta tardía de un filtro anterior no pisa la actual', async () => {
    const inicial = diferida();
    const diseno = diferida();
    listarCursos.mockReturnValueOnce(inicial.promesa).mockReturnValueOnce(diseno.promesa);
    await montar();

    await pulsar(filtro('Diseño'));
    await act(async () => {
      diseno.resolver(paginaDe([cursoDePrueba({ titulo: 'Figma', categoria: 'diseno' })]));
    });
    await act(async () => {
      inicial.resolver(paginaDe([cursoDePrueba({ titulo: 'Todos los cursos' })]));
    });
    await esperar();

    expect(titulos()).toEqual(['Figma']);
  });

  it('con varias páginas muestra la paginación y Siguiente conserva búsqueda y categoría', async () => {
    listarCursos.mockResolvedValue(paginaDe([cursoDePrueba()], { total: 20, totalPages: 3 }));
    const router = await montar('/cursos?q=node&categoria=programacion');
    expect(contenedor.textContent).toContain('Página 1 de 3');

    await pulsar(
      [...contenedor.querySelectorAll('button')].find((b) => b.textContent === 'Siguiente'),
    );

    expect(ultimaLlamada()).toEqual({ page: 2, limit: 9, categoria: 'programacion', q: 'node' });
    expect(router.state.location.search).toBe('?q=node&categoria=programacion&page=2');
  });

  it('con una sola página no muestra la paginación', async () => {
    listarCursos.mockResolvedValue(paginaDe([cursoDePrueba()]));
    await montar();

    expect(contenedor.querySelector('nav[aria-label="Paginación"]')).toBeNull();
  });

  it('sin resultados para una búsqueda lo dice, sin decir que no hay cursos publicados', async () => {
    listarCursos.mockResolvedValue(paginaDe([]));
    await montar('/cursos?q=zzz');

    expect(contenedor.textContent).toContain('No encontramos cursos');
    expect(contenedor.textContent).not.toContain('Todavía no hay cursos publicados');
  });

  it('sin cursos y sin filtros muestra el vacío', async () => {
    listarCursos.mockResolvedValue(paginaDe([]));
    await montar();

    expect(contenedor.textContent).toContain('Todavía no hay cursos publicados');
  });

  it('un error muestra el mensaje de la API y Reintentar vuelve a pedir', async () => {
    listarCursos.mockRejectedValueOnce({
      response: { status: 500, data: { error: { code: 'ERROR_INTERNO', message: 'Algo falló' } } },
    });
    listarCursos.mockResolvedValueOnce(paginaDe([cursoDePrueba()]));
    await montar();

    expect(contenedor.querySelector('[role="alert"]').textContent).toContain('Algo falló');

    await pulsar(
      [...contenedor.querySelectorAll('button')].find((b) => b.textContent === 'Reintentar'),
    );

    expect(listarCursos).toHaveBeenCalledTimes(2);
    expect(contenedor.querySelector('[role="alert"]')).toBeNull();
    expect(titulos()).toEqual(['React desde cero']);
  });
});
