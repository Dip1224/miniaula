import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from './api.js';
import { listarCursos, obtenerCurso } from './catalogo.js';

vi.mock('./api.js', () => ({ api: { get: vi.fn() } }));

beforeEach(() => {
  vi.resetAllMocks();
});

describe('servicio del catálogo', () => {
  it('listarCursos manda página, límite, categoría y búsqueda', async () => {
    const respuesta = { data: [], meta: { page: 2, limit: 9, total: 0, totalPages: 0 } };
    api.get.mockResolvedValue({ data: respuesta });

    await expect(
      listarCursos({ page: 2, limit: 9, categoria: 'diseno', q: 'figma' }),
    ).resolves.toBe(respuesta);
    expect(api.get).toHaveBeenCalledWith('/cursos', {
      params: { page: 2, limit: 9, categoria: 'diseno', q: 'figma' },
    });
  });

  it('listarCursos sin categoría ni búsqueda no manda esos parámetros', async () => {
    api.get.mockResolvedValue({ data: {} });

    await listarCursos({ page: 1, limit: 9, categoria: undefined, q: undefined });

    expect(api.get.mock.calls[0][1]).toEqual({ params: { page: 1, limit: 9 } });
  });

  it('obtenerCurso pide /cursos/:id y devuelve el cuerpo', async () => {
    const curso = { id: 4, titulo: 'Node', lecciones: [] };
    api.get.mockResolvedValue({ data: curso });

    await expect(obtenerCurso('4')).resolves.toBe(curso);
    expect(api.get).toHaveBeenCalledWith('/cursos/4');
  });
});
