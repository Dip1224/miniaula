// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContexto } from '../context/authContexto.js';
import { pulsar } from '../pruebas/dom.js';
import { usuarioDePrueba } from '../pruebas/tokenDePrueba.js';
import { obtenerCurso } from '../services/catalogo.js';
import { buscarProgreso } from '../services/aprendizaje.js';
import { inscribirse } from '../services/inscripciones.js';
import DetalleCurso from './DetalleCurso.jsx';

vi.mock('../services/catalogo.js', () => ({ obtenerCurso: vi.fn() }));
vi.mock('../services/aprendizaje.js', () => ({ buscarProgreso: vi.fn() }));
vi.mock('../services/inscripciones.js', () => ({ inscribirse: vi.fn() }));

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let raiz;
let contenedor;

const estudiante = usuarioDePrueba({ id: 5, rol: 'estudiante' });
const instructor = usuarioDePrueba({ id: 9, rol: 'instructor' });

function cursoDePrueba(cambios = {}) {
  return {
    id: 7,
    titulo: 'React desde cero',
    descripcion: 'Aprende React paso a paso.',
    categoria: 'programacion',
    nivel: 'basico',
    estado: 'publicado',
    creadoEn: '2026-11-12T14:00:00.000Z',
    totalLecciones: 2,
    lecciones: [
      { id: 31, titulo: 'Introducción', tipo: 'contenido', orden: 1 },
      { id: 32, titulo: 'Cuestionario 1', tipo: 'cuestionario', orden: 2 },
    ],
    ...cambios,
  };
}

// Progreso de `React desde cero`: cada estado es el de la lección 31, 32, ... en ese orden.
function progresoDePrueba(...estados) {
  const lecciones = estados.length > 0 ? estados : ['disponible', 'bloqueada'];
  return {
    cursoId: 7,
    porcentaje: 0,
    completado: false,
    lecciones: lecciones.map((estado, i) => ({ id: 31 + i, orden: i + 1, estado })),
  };
}

function falla(status, code, message) {
  return { response: { status, data: { error: { code, message, details: null } } } };
}

function diferida() {
  const control = {};
  control.promesa = new Promise((resolver, rechazar) => {
    control.resolver = resolver;
    control.rechazar = rechazar;
  });
  return control;
}

async function montar({ usuario = null, ruta = '/cursos/7' } = {}) {
  const router = createMemoryRouter(
    [
      { path: '/cursos/:id', element: <DetalleCurso /> },
      { path: '/cursos', element: <p>Catálogo</p> },
      { path: '/login', element: <p>Login</p> },
      { path: '/registro', element: <p>Registro</p> },
    ],
    { initialEntries: [ruta] },
  );
  await act(async () => {
    raiz.render(
      <AuthContexto value={{ usuario }}>
        <RouterProvider router={router} />
      </AuthContexto>,
    );
  });
  return router;
}

const boton = (texto) =>
  [...contenedor.querySelectorAll('button')].find((b) => b.textContent === texto);
const enlace = (texto) =>
  [...contenedor.querySelectorAll('a')].find((a) => a.textContent === texto);
const alerta = () => contenedor.querySelector('[role="alert"]')?.textContent ?? null;
const estado = () => contenedor.querySelector('[role="status"]')?.textContent ?? null;

beforeEach(() => {
  vi.resetAllMocks();
  obtenerCurso.mockResolvedValue(cursoDePrueba());
  buscarProgreso.mockResolvedValue(null);
  contenedor = document.createElement('div');
  document.body.append(contenedor);
  raiz = createRoot(contenedor);
});

afterEach(() => {
  act(() => raiz.unmount());
  contenedor.remove();
});

describe('Detalle del curso', () => {
  it('muestra el curso y su temario con el tipo de cada lección, sin contenido', async () => {
    await montar();

    expect(contenedor.querySelector('h1').textContent).toBe('React desde cero');
    expect(contenedor.textContent).toContain('Programación · Básico · 2 lecciones');
    expect(contenedor.textContent).toContain('Aprende React paso a paso.');
    const items = [...contenedor.querySelectorAll('ol li')].map((li) => li.textContent);
    expect(items).toEqual(['1. IntroducciónContenido', '2. Cuestionario 1Cuestionario']);
    expect(obtenerCurso).toHaveBeenCalledWith('7');
  });

  it('mientras carga muestra un título y el aviso de carga', async () => {
    obtenerCurso.mockReturnValue(new Promise(() => {}));
    await montar();

    expect(estado()).toContain('Cargando');
    expect(contenedor.querySelector('h1').textContent).toBe('Detalle del curso');
  });

  it('un curso inexistente muestra su vista de "no encontrado" con salida al catálogo', async () => {
    obtenerCurso.mockRejectedValue(falla(404, 'NO_ENCONTRADO', 'Curso no encontrado'));
    await montar();

    expect(contenedor.querySelector('h1').textContent).toBe('Curso no encontrado');
    expect(enlace('Ver el catálogo').getAttribute('href')).toBe('/cursos');
  });

  it('un id inválido muestra "no encontrado" sin llamar a la API', async () => {
    await montar({ ruta: '/cursos/abc' });

    expect(contenedor.querySelector('h1').textContent).toBe('Página no encontrada');
    expect(obtenerCurso).not.toHaveBeenCalled();
  });

  it('un error de carga muestra el mensaje y Reintentar vuelve a pedir', async () => {
    obtenerCurso.mockRejectedValueOnce(falla(500, 'ERROR_INTERNO', 'Algo falló'));
    await montar();
    expect(alerta()).toContain('Algo falló');
    expect(contenedor.querySelector('h1').textContent).toBe('Detalle del curso');

    await pulsar(boton('Reintentar'));

    expect(obtenerCurso).toHaveBeenCalledTimes(2);
    const titulos = [...contenedor.querySelectorAll('h1')].map((h1) => h1.textContent);
    expect(titulos).toEqual(['React desde cero']);
  });

  describe('botón según la sesión', () => {
    it('sin sesión ofrece ingresar y crear cuenta, sin consultar inscripciones', async () => {
      await montar();

      expect(enlace('Ingresa para inscribirte').getAttribute('href')).toBe('/login');
      expect(enlace('Crear cuenta').getAttribute('href')).toBe('/registro');
      expect(boton('Inscribirme')).toBeUndefined();
      expect(buscarProgreso).not.toHaveBeenCalled();
    });

    it('sin sesión, ingresar lleva a login recordando el detalle para volver', async () => {
      const router = await montar();

      await pulsar(enlace('Ingresa para inscribirte'));

      expect(router.state.location.pathname).toBe('/login');
      expect(router.state.location.state.desde.pathname).toBe('/cursos/7');
    });

    it('el instructor no ve botón de inscripción ni de continuar y no se consulta nada', async () => {
      await montar({ usuario: instructor });

      expect(contenedor.querySelector('h1')).not.toBeNull();
      expect(boton('Inscribirme')).toBeUndefined();
      expect(enlace('Continuar')).toBeUndefined();
      expect(enlace('Ingresa para inscribirte')).toBeUndefined();
      expect(buscarProgreso).not.toHaveBeenCalled();
    });

    it('el estudiante no inscrito ve "Inscribirme"', async () => {
      await montar({ usuario: estudiante });

      expect(buscarProgreso).toHaveBeenCalledWith(7);
      expect(boton('Inscribirme')).toBeDefined();
      expect(enlace('Continuar')).toBeUndefined();
    });

    it('el estudiante inscrito ve "Continuar" hacia la primera lección y no "Inscribirme"', async () => {
      buscarProgreso.mockResolvedValue(progresoDePrueba());
      await montar({ usuario: estudiante });

      expect(enlace('Continuar').getAttribute('href')).toBe('/cursos/7/lecciones/31');
      expect(boton('Inscribirme')).toBeUndefined();
      expect(inscribirse).not.toHaveBeenCalled();
    });

    it('«Continuar» lleva a la lección disponible según el progreso', async () => {
      buscarProgreso.mockResolvedValue(progresoDePrueba('completada', 'disponible'));
      await montar({ usuario: estudiante });

      expect(enlace('Continuar').getAttribute('href')).toBe('/cursos/7/lecciones/32');
    });

    it('con todas las lecciones completadas «Continuar» lleva a la primera', async () => {
      buscarProgreso.mockResolvedValue(progresoDePrueba('completada', 'completada'));
      await montar({ usuario: estudiante });

      expect(enlace('Continuar').getAttribute('href')).toBe('/cursos/7/lecciones/31');
    });

    it('mientras comprueba la inscripción no ofrece "Inscribirme"', async () => {
      buscarProgreso.mockReturnValue(new Promise(() => {}));
      await montar({ usuario: estudiante });

      expect(estado()).toContain('Cargando');
      expect(boton('Inscribirme')).toBeUndefined();
    });

    it('si falla la comprobación lo avisa y Reintentar vuelve a consultar', async () => {
      buscarProgreso.mockRejectedValueOnce(falla(500, 'ERROR_INTERNO', 'Algo falló'));
      await montar({ usuario: estudiante });
      expect(alerta()).toContain('Algo falló');
      expect(boton('Inscribirme')).toBeUndefined();

      await pulsar(boton('Reintentar'));

      expect(buscarProgreso).toHaveBeenCalledTimes(2);
      expect(boton('Inscribirme')).toBeDefined();
    });

    it('un curso archivado no se puede inscribir: ni invitado ni estudiante ven el botón', async () => {
      obtenerCurso.mockResolvedValue(cursoDePrueba({ estado: 'archivado' }));

      await montar();
      expect(contenedor.textContent).toContain('Archivado');
      expect(contenedor.textContent).toContain('ya no admite inscripciones');
      expect(enlace('Ingresa para inscribirte')).toBeUndefined();

      act(() => raiz.unmount());
      raiz = createRoot(contenedor);
      await montar({ usuario: estudiante });
      expect(contenedor.textContent).toContain('ya no admite inscripciones');
      expect(boton('Inscribirme')).toBeUndefined();
    });

    it('el inscrito en un curso archivado conserva "Continuar"', async () => {
      obtenerCurso.mockResolvedValue(cursoDePrueba({ estado: 'archivado' }));
      buscarProgreso.mockResolvedValue(progresoDePrueba());
      await montar({ usuario: estudiante });

      expect(contenedor.textContent).toContain('Archivado');
      expect(enlace('Continuar')).toBeDefined();
      expect(contenedor.textContent).not.toContain('ya no admite inscripciones');
    });
  });

  describe('inscribirse', () => {
    it('con 201 pasa a "Continuar" hacia la primera lección y lo avisa', async () => {
      inscribirse.mockResolvedValue({ id: 1, cursoId: 7, completado: false });
      buscarProgreso.mockResolvedValueOnce(null).mockResolvedValueOnce(progresoDePrueba());
      await montar({ usuario: estudiante });

      await pulsar(boton('Inscribirme'));

      expect(inscribirse).toHaveBeenCalledWith(7);
      expect(buscarProgreso).toHaveBeenCalledTimes(2);
      expect(boton('Inscribirme')).toBeUndefined();
      expect(enlace('Continuar').getAttribute('href')).toBe('/cursos/7/lecciones/31');
      expect(estado()).toContain('Te inscribiste');
      expect(alerta()).toBeNull();
    });

    it('mientras se envía el botón queda deshabilitado, así que no se inscribe dos veces', async () => {
      const envio = diferida();
      inscribirse.mockReturnValue(envio.promesa);
      await montar({ usuario: estudiante });

      await pulsar(boton('Inscribirme'));
      expect(boton('Inscribiendo…').disabled).toBe(true);
      await pulsar(boton('Inscribiendo…'));
      expect(inscribirse).toHaveBeenCalledTimes(1);

      await act(async () => envio.resolver({ id: 1 }));
      expect(enlace('Continuar')).toBeDefined();
    });

    it('con 409 (ya estaba inscrito) pasa a "Continuar" sin mostrar un error', async () => {
      inscribirse.mockRejectedValue(
        falla(409, 'INSCRIPCION_DUPLICADA', 'Ya estás inscrito en este curso'),
      );
      buscarProgreso
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(progresoDePrueba('completada', 'disponible'));
      await montar({ usuario: estudiante });

      await pulsar(boton('Inscribirme'));

      expect(buscarProgreso).toHaveBeenCalledTimes(2);
      expect(enlace('Continuar').getAttribute('href')).toBe('/cursos/7/lecciones/32');
      expect(boton('Inscribirme')).toBeUndefined();
      expect(estado()).toContain('Ya estabas inscrito');
      expect(alerta()).toBeNull();
    });

    it('«Continuar» aparece sin esperar el progreso y se actualiza cuando llega', async () => {
      const progreso = diferida();
      inscribirse.mockResolvedValue({ id: 1 });
      buscarProgreso.mockResolvedValueOnce(null).mockReturnValueOnce(progreso.promesa);
      await montar({ usuario: estudiante });

      await pulsar(boton('Inscribirme'));

      expect(enlace('Continuar').getAttribute('href')).toBe('/cursos/7/lecciones/31');
      expect(contenedor.textContent).not.toContain('Cargando');

      await act(async () => progreso.resolver(progresoDePrueba('completada', 'disponible')));
      expect(enlace('Continuar').getAttribute('href')).toBe('/cursos/7/lecciones/32');
    });

    it('si falla la recarga del progreso tras inscribirse, sigue «Continuar» sin error', async () => {
      inscribirse.mockResolvedValue({ id: 1 });
      buscarProgreso
        .mockResolvedValueOnce(null)
        .mockRejectedValueOnce(falla(500, 'ERROR_INTERNO', 'Algo falló'));
      await montar({ usuario: estudiante });

      await pulsar(boton('Inscribirme'));

      expect(buscarProgreso).toHaveBeenCalledTimes(2);
      expect(enlace('Continuar').getAttribute('href')).toBe('/cursos/7/lecciones/31');
      expect(estado()).toContain('Te inscribiste');
      expect(alerta()).toBeNull();
    });

    it('con 422 CURSO_ARCHIVADO muestra el mensaje de la API y deja de ofrecer inscribirse', async () => {
      inscribirse.mockRejectedValue(
        falla(422, 'CURSO_ARCHIVADO', 'El curso está archivado y no admite inscripciones'),
      );
      await montar({ usuario: estudiante });

      await pulsar(boton('Inscribirme'));

      expect(alerta()).toContain('El curso está archivado y no admite inscripciones');
      expect(boton('Inscribirme')).toBeUndefined();
      expect(enlace('Continuar')).toBeUndefined();
    });

    it('con 404 (el curso ya no está disponible) muestra el mensaje en la vista', async () => {
      inscribirse.mockRejectedValue(falla(404, 'NO_ENCONTRADO', 'Curso no encontrado'));
      await montar({ usuario: estudiante });

      await pulsar(boton('Inscribirme'));

      expect(alerta()).toContain('Curso no encontrado');
    });

    it('con un error inesperado lo muestra y deja volver a intentar', async () => {
      inscribirse.mockRejectedValueOnce(falla(500, 'ERROR_INTERNO', 'Algo falló'));
      inscribirse.mockResolvedValueOnce({ id: 1 });
      await montar({ usuario: estudiante });

      await pulsar(boton('Inscribirme'));
      expect(alerta()).toContain('Algo falló');
      expect(boton('Inscribirme').disabled).toBe(false);

      await pulsar(boton('Inscribirme'));
      expect(alerta()).toBeNull();
      expect(enlace('Continuar')).toBeDefined();
    });

    it('sin conexión muestra el mensaje de red en la vista', async () => {
      inscribirse.mockRejectedValue(new Error('Network Error'));
      await montar({ usuario: estudiante });

      await pulsar(boton('Inscribirme'));

      expect(alerta()).toContain('No se pudo conectar con el servidor');
    });
  });
});
