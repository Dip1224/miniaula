import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from './api.js';
import {
  actualizarCurso,
  cambiarEstadoCurso,
  crearCurso,
  eliminarCurso,
  listarMisCursos,
  obtenerMiCurso,
} from './cursosInstructor.js';

vi.mock('./api.js', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

const CURSO = { titulo: 'React desde cero', categoria: 'programacion', nivel: 'basico' };

beforeEach(() => {
  vi.resetAllMocks();
});

describe('servicio de cursos del instructor', () => {
  it('listarMisCursos pide /instructor/cursos con página, límite y estado', async () => {
    const pagina = { data: [], meta: { page: 2, limit: 10, total: 0, totalPages: 0 } };
    api.get.mockResolvedValue({ data: pagina });

    await expect(listarMisCursos({ page: 2, limit: 10, estado: 'publicado' })).resolves.toBe(
      pagina,
    );
    expect(api.get).toHaveBeenCalledWith('/instructor/cursos', {
      params: { page: 2, limit: 10, estado: 'publicado' },
    });
  });

  it('listarMisCursos sin estado no manda el parámetro', async () => {
    api.get.mockResolvedValue({ data: {} });

    await listarMisCursos({ page: 1, limit: 10 });

    const [, opciones] = api.get.mock.calls[0];
    expect(Object.keys(opciones.params).sort()).toEqual(['limit', 'page']);
  });

  it('obtenerMiCurso pide el detalle del instructor', async () => {
    api.get.mockResolvedValue({ data: { id: 5 } });

    await expect(obtenerMiCurso(5)).resolves.toEqual({ id: 5 });
    expect(api.get).toHaveBeenCalledWith('/instructor/cursos/5');
  });

  it('crearCurso y actualizarCurso mandan los datos tal cual', async () => {
    api.post.mockResolvedValue({ data: { id: 5, ...CURSO } });
    api.put.mockResolvedValue({ data: { id: 5, ...CURSO } });

    await expect(crearCurso(CURSO)).resolves.toEqual({ id: 5, ...CURSO });
    await expect(actualizarCurso(5, CURSO)).resolves.toEqual({ id: 5, ...CURSO });
    expect(api.post).toHaveBeenCalledWith('/cursos', CURSO);
    expect(api.put).toHaveBeenCalledWith('/cursos/5', CURSO);
  });

  it('eliminarCurso y cambiarEstadoCurso usan sus rutas', async () => {
    api.delete.mockResolvedValue({ data: '' });
    api.patch.mockResolvedValue({ data: { id: 5, estado: 'publicado' } });

    await eliminarCurso(5);
    await expect(cambiarEstadoCurso(5, 'publicado')).resolves.toEqual({
      id: 5,
      estado: 'publicado',
    });
    expect(api.delete).toHaveBeenCalledWith('/cursos/5');
    expect(api.patch).toHaveBeenCalledWith('/cursos/5/estado', { estado: 'publicado' });
  });

  it('un id con caracteres de ruta no cambia el endpoint', async () => {
    api.get.mockResolvedValue({ data: {} });

    await obtenerMiCurso('../users/me');

    expect(api.get).toHaveBeenCalledWith('/instructor/cursos/..%2Fusers%2Fme');
  });
});
