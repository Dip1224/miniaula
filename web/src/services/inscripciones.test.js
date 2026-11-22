import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from './api.js';
import { inscribirse, listarMisInscripciones } from './inscripciones.js';

vi.mock('./api.js', () => ({ api: { get: vi.fn(), post: vi.fn() } }));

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
});
