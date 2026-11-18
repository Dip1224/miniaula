import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from './api.js';
import {
  actualizarLeccion,
  crearLeccion,
  eliminarLeccion,
  obtenerMiLeccion,
  reordenarLecciones,
} from './lecciones.js';

vi.mock('./api.js', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

const LECCION = { tipo: 'cuestionario', titulo: 'Repaso', notaMinima: 70 };

beforeEach(() => {
  vi.resetAllMocks();
});

describe('servicio de lecciones', () => {
  it('obtenerMiLeccion lee la lección propia con sus preguntas', async () => {
    api.get.mockResolvedValue({ data: { id: 9, ...LECCION, preguntas: [] } });

    await expect(obtenerMiLeccion(9)).resolves.toEqual({ id: 9, ...LECCION, preguntas: [] });
    expect(api.get).toHaveBeenCalledWith('/instructor/lecciones/9');
  });

  it('crearLeccion manda la lección al curso y devuelve la creada', async () => {
    api.post.mockResolvedValue({ data: { id: 9, ...LECCION } });

    await expect(crearLeccion(7, LECCION)).resolves.toEqual({ id: 9, ...LECCION });
    expect(api.post).toHaveBeenCalledWith('/cursos/7/lecciones', LECCION);
  });

  it('actualizarLeccion reemplaza la lección por su id', async () => {
    api.put.mockResolvedValue({ data: { id: 9, ...LECCION } });

    await expect(actualizarLeccion(9, LECCION)).resolves.toEqual({ id: 9, ...LECCION });
    expect(api.put).toHaveBeenCalledWith('/lecciones/9', LECCION);
  });

  it('eliminarLeccion borra la lección por su id', async () => {
    api.delete.mockResolvedValue({ data: '' });

    await eliminarLeccion(9);
    expect(api.delete).toHaveBeenCalledWith('/lecciones/9');
  });

  it('reordenarLecciones manda la lista completa de ids y devuelve las lecciones', async () => {
    const respuesta = { lecciones: [{ id: 12 }, { id: 11 }] };
    api.patch.mockResolvedValue({ data: respuesta });

    await expect(reordenarLecciones(7, [12, 11])).resolves.toBe(respuesta);
    expect(api.patch).toHaveBeenCalledWith('/cursos/7/lecciones/orden', { orden: [12, 11] });
  });

  it('codifica el id en la ruta', async () => {
    api.delete.mockResolvedValue({ data: '' });

    await eliminarLeccion('1/2');
    expect(api.delete).toHaveBeenCalledWith('/lecciones/1%2F2');
  });

  it('un error de la API llega tal cual a quien llama', async () => {
    const error = { response: { status: 422, data: { error: { code: 'CURSO_CON_AVANCE' } } } };
    api.patch.mockRejectedValue(error);

    await expect(reordenarLecciones(7, [11])).rejects.toBe(error);
  });
});
