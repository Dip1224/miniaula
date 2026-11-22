import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from './api.js';
import {
  buscarProgreso,
  completarLeccion,
  obtenerLeccion,
  obtenerProgreso,
  rendirCuestionario,
} from './aprendizaje.js';

vi.mock('./api.js', () => ({ api: { get: vi.fn(), post: vi.fn() } }));

function falla(status, code) {
  return { response: { status, data: { error: { code, message: 'x', details: null } } } };
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('servicio de aprendizaje', () => {
  it('obtenerLeccion pide la lección y devuelve el cuerpo', async () => {
    const leccion = { id: 31, cursoId: 7, tipo: 'contenido' };
    api.get.mockResolvedValue({ data: leccion });

    await expect(obtenerLeccion('31')).resolves.toBe(leccion);
    expect(api.get).toHaveBeenCalledWith('/lecciones/31');
  });

  it('obtenerProgreso pide el progreso del curso y devuelve el cuerpo', async () => {
    const progreso = { cursoId: 7, porcentaje: 50, lecciones: [] };
    api.get.mockResolvedValue({ data: progreso });

    await expect(obtenerProgreso(7)).resolves.toBe(progreso);
    expect(api.get).toHaveBeenCalledWith('/cursos/7/progreso');
  });

  it('buscarProgreso devuelve el progreso si el estudiante está inscrito', async () => {
    const progreso = { cursoId: 7, porcentaje: 0, lecciones: [] };
    api.get.mockResolvedValue({ data: progreso });

    await expect(buscarProgreso(7)).resolves.toBe(progreso);
  });

  it('buscarProgreso devuelve null con 403 NO_INSCRITO', async () => {
    api.get.mockRejectedValue(falla(403, 'NO_INSCRITO'));

    await expect(buscarProgreso(7)).resolves.toBeNull();
  });

  it.each([
    ['otro 403', falla(403, 'LECCION_BLOQUEADA')],
    ['401', falla(401, 'NO_AUTENTICADO')],
    ['404', falla(404, 'NO_ENCONTRADO')],
    ['500', falla(500, 'ERROR_INTERNO')],
    ['un fallo sin respuesta', new Error('Network Error')],
  ])('buscarProgreso propaga %s', async (_caso, error) => {
    api.get.mockRejectedValue(error);

    await expect(buscarProgreso(7)).rejects.toBe(error);
  });

  it('completarLeccion hace POST sin cuerpo y devuelve el resultado', async () => {
    const resultado = { leccionId: 31, completada: true, porcentaje: 50, cursoCompletado: false };
    api.post.mockResolvedValue({ data: resultado });

    await expect(completarLeccion(31)).resolves.toBe(resultado);
    expect(api.post).toHaveBeenCalledWith('/lecciones/31/completar');
  });

  it('rendirCuestionario envía las respuestas y devuelve el intento', async () => {
    const respuestas = [{ preguntaId: 4, indice: 1 }];
    const intento = { nota: 100, aprobado: true, intento: 1 };
    api.post.mockResolvedValue({ data: intento });

    await expect(rendirCuestionario(32, respuestas)).resolves.toBe(intento);
    expect(api.post).toHaveBeenCalledWith('/lecciones/32/intentos', { respuestas });
  });

  it('codifica los ids en la ruta', async () => {
    api.get.mockResolvedValue({ data: {} });
    api.post.mockResolvedValue({ data: {} });

    await obtenerLeccion('a/b');
    await obtenerProgreso('7?x=1');
    await completarLeccion('1#2');

    expect(api.get).toHaveBeenNthCalledWith(1, '/lecciones/a%2Fb');
    expect(api.get).toHaveBeenNthCalledWith(2, '/cursos/7%3Fx%3D1/progreso');
    expect(api.post).toHaveBeenCalledWith('/lecciones/1%232/completar');
  });

  it('deja pasar el error de la API', async () => {
    const error = new Error('caído');
    api.get.mockRejectedValue(error);

    await expect(obtenerLeccion(31)).rejects.toBe(error);
  });
});
