import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { aplicarErroresDeApi } from '../formularios/erroresDeApi.js';
import { CATEGORIAS, ETIQUETAS_CATEGORIA, ETIQUETAS_NIVEL, NIVELES } from '../utils/catalogos.js';

// Ayuda de UI: las mismas reglas que valida la API, que es la que manda.
const esquemaCurso = z.object({
  titulo: z
    .string()
    .trim()
    .min(3, 'El título debe tener al menos 3 caracteres')
    .max(120, 'El título puede tener hasta 120 caracteres'),
  descripcion: z.string().trim().max(2000, 'La descripción puede tener hasta 2000 caracteres'),
  categoria: z.enum(CATEGORIAS, { error: 'Elige una categoría' }),
  nivel: z.enum(NIVELES, { error: 'Elige un nivel' }),
});

const VACIO = { titulo: '', descripcion: '', categoria: '', nivel: '' };
const CAMPOS = Object.keys(VACIO);

const CONTROL =
  'w-full rounded-md border border-slate-300 bg-white px-3 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-slate-900 aria-invalid:border-red-500';

function valoresDe(curso) {
  if (!curso) return VACIO;
  const { titulo, descripcion, categoria, nivel } = curso;
  return { titulo, descripcion: descripcion ?? '', categoria, nivel };
}

function atributos(nombre, error) {
  return {
    id: `curso-${nombre}`,
    'aria-invalid': error ? 'true' : 'false',
    'aria-describedby': error ? `curso-${nombre}-error` : undefined,
  };
}

function Campo({ nombre, etiqueta, error, children }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={`curso-${nombre}`} className="text-sm font-medium text-slate-700">
        {etiqueta}
      </label>
      {children}
      {error && (
        <p id={`curso-${nombre}-error`} className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

// `alEnviar(datos)` devuelve una promesa; si la rechaza un error de la API, los errores
// por campo van debajo de cada campo y el resto arriba del formulario.
export function FormularioCurso({ curso, textoEnviar, bloqueado = false, alEnviar }) {
  const [errorGeneral, setErrorGeneral] = useState(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(esquemaCurso), defaultValues: valoresDe(curso) });

  async function enviar(datos) {
    setErrorGeneral(null);
    try {
      await alEnviar(datos);
    } catch (error) {
      setErrorGeneral(aplicarErroresDeApi(error, setError, { campos: CAMPOS }));
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit(enviar)} className="flex flex-col gap-4">
      {errorGeneral && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm break-words text-red-800"
        >
          {errorGeneral}
        </p>
      )}

      <Campo nombre="titulo" etiqueta="Título" error={errors.titulo?.message}>
        <input
          type="text"
          {...atributos('titulo', errors.titulo)}
          {...register('titulo')}
          className={`${CONTROL} min-h-11`}
        />
      </Campo>

      <Campo
        nombre="descripcion"
        etiqueta="Descripción (opcional)"
        error={errors.descripcion?.message}
      >
        <textarea
          rows={4}
          {...atributos('descripcion', errors.descripcion)}
          {...register('descripcion')}
          className={`${CONTROL} py-2`}
        />
      </Campo>

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo nombre="categoria" etiqueta="Categoría" error={errors.categoria?.message}>
          <select
            {...atributos('categoria', errors.categoria)}
            {...register('categoria')}
            className={`${CONTROL} min-h-11`}
          >
            <option value="">Elige una categoría</option>
            {CATEGORIAS.map((valor) => (
              <option key={valor} value={valor}>
                {ETIQUETAS_CATEGORIA[valor]}
              </option>
            ))}
          </select>
        </Campo>

        <Campo nombre="nivel" etiqueta="Nivel" error={errors.nivel?.message}>
          <select
            {...atributos('nivel', errors.nivel)}
            {...register('nivel')}
            className={`${CONTROL} min-h-11`}
          >
            <option value="">Elige un nivel</option>
            {NIVELES.map((valor) => (
              <option key={valor} value={valor}>
                {ETIQUETAS_NIVEL[valor]}
              </option>
            ))}
          </select>
        </Campo>
      </div>

      <div>
        <button
          type="submit"
          disabled={isSubmitting || bloqueado}
          className="inline-flex min-h-11 items-center rounded-md bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {textoEnviar}
        </button>
      </div>
    </form>
  );
}
