import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from './api.js';
import { actualizarPregunta, crearPregunta, eliminarPregunta } from './preguntas.js';

vi.mock('./api.js', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

const PREGUNTA = { enunciado: '¿1 + 1?', opciones: ['1', '2'], indiceCorrecto: 1 };

beforeEach(() => {
  vi.resetAllMocks();
});

describe('servicio de preguntas', () => {
  it('crearPregunta la manda a la lección y devuelve la creada', async () => {
    api.post.mockResolvedValue({ data: { id: 5, enunciado: '¿1 + 1?', opciones: ['1', '2'] } });

    await expect(crearPregunta(22, PREGUNTA)).resolves.toEqual({
      id: 5,
      enunciado: '¿1 + 1?',
      opciones: ['1', '2'],
    });
    expect(api.post).toHaveBeenCalledWith('/lecciones/22/preguntas', PREGUNTA);
  });

  it('actualizarPregunta reemplaza la pregunta por su id', async () => {
    api.put.mockResolvedValue({ data: { id: 5, enunciado: '¿1 + 1?', opciones: ['1', '2'] } });

    await actualizarPregunta(5, PREGUNTA);
    expect(api.put).toHaveBeenCalledWith('/preguntas/5', PREGUNTA);
  });

  it('eliminarPregunta borra la pregunta por su id', async () => {
    api.delete.mockResolvedValue({ data: '' });

    await eliminarPregunta(5);
    expect(api.delete).toHaveBeenCalledWith('/preguntas/5');
  });
});
