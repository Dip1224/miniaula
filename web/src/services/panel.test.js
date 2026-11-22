import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from './api.js';
import { obtenerResumen } from './panel.js';

vi.mock('./api.js', () => ({ api: { get: vi.fn() } }));

beforeEach(() => {
  vi.resetAllMocks();
});

describe('servicio del panel del curso', () => {
  it('obtenerResumen pide el resumen del curso y devuelve el cuerpo', async () => {
    const resumen = { cursoId: 5, inscritos: 0 };
    api.get.mockResolvedValue({ data: resumen });

    await expect(obtenerResumen(5)).resolves.toBe(resumen);
    expect(api.get).toHaveBeenCalledWith('/instructor/cursos/5/resumen');
  });

  it('un id con caracteres de ruta no cambia el endpoint', async () => {
    api.get.mockResolvedValue({ data: {} });

    await obtenerResumen('../users/me');

    expect(api.get).toHaveBeenCalledWith('/instructor/cursos/..%2Fusers%2Fme/resumen');
  });

  it('un error de la API se propaga tal cual', async () => {
    const error = { response: { status: 403, data: { error: { code: 'SIN_PERMISO' } } } };
    api.get.mockRejectedValue(error);

    await expect(obtenerResumen(5)).rejects.toBe(error);
  });
});
