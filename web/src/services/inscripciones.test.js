import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from './api.js';
import { buscarInscripcion, inscribirse, listarMisInscripciones } from './inscripciones.js';

vi.mock('./api.js', () => ({ api: { get: vi.fn(), post: vi.fn() } }));

function inscripcion(cursoId) {
  return { id: cursoId * 10, curso: { id: cursoId }, porcentaje: 0, completado: false };
}

function pagina(data, page, totalPages) {
  return { data: { data, meta: { page, limit: 50, total: data.length, totalPages } } };
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('servicio de inscripciones', () => {
  it('inscribirse hace POST a la inscripción del curso y devuelve el cuerpo', async () => {
    const creada = { id: 1, cursoId: 7, completado: false };
    api.post.mockResolvedValue({ data: creada });

    await expect(inscribirse(7)).resolves.toBe(creada);
    expect(api.post).toHaveBeenCalledWith('/cursos/7/inscripcion');
  });

  it('listarMisInscripciones pide /inscripciones/mias con página y límite', async () => {
    api.get.mockResolvedValue({ data: { data: [], meta: {} } });

    await listarMisInscripciones({ page: 2, limit: 10 });

    expect(api.get).toHaveBeenCalledWith('/inscripciones/mias', { params: { page: 2, limit: 10 } });
  });

  it('buscarInscripcion encuentra el curso en la primera página sin pedir más', async () => {
    api.get.mockResolvedValue(pagina([inscripcion(3), inscripcion(7)], 1, 2));

    await expect(buscarInscripcion('7')).resolves.toEqual(inscripcion(7));
    expect(api.get).toHaveBeenCalledTimes(1);
    expect(api.get).toHaveBeenCalledWith('/inscripciones/mias', { params: { page: 1, limit: 50 } });
  });

  it('buscarInscripcion sigue con las demás páginas hasta encontrarlo', async () => {
    api.get
      .mockResolvedValueOnce(pagina([inscripcion(1)], 1, 3))
      .mockResolvedValueOnce(pagina([inscripcion(2)], 2, 3))
      .mockResolvedValueOnce(pagina([inscripcion(9)], 3, 3));

    await expect(buscarInscripcion(9)).resolves.toEqual(inscripcion(9));
    expect(api.get).toHaveBeenCalledTimes(3);
  });

  it('buscarInscripcion devuelve null si no está en ninguna página', async () => {
    api.get
      .mockResolvedValueOnce(pagina([inscripcion(1)], 1, 2))
      .mockResolvedValueOnce(pagina([inscripcion(2)], 2, 2));

    await expect(buscarInscripcion(9)).resolves.toBeNull();
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it('buscarInscripcion sin inscripciones devuelve null tras una sola consulta', async () => {
    api.get.mockResolvedValue(pagina([], 1, 0));

    await expect(buscarInscripcion(9)).resolves.toBeNull();
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  it('buscarInscripcion deja pasar el error de la API', async () => {
    const error = new Error('caído');
    api.get.mockRejectedValue(error);

    await expect(buscarInscripcion(9)).rejects.toBe(error);
  });
});
