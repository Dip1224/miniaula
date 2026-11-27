import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { aplicarErroresDeApi } from '../formularios/erroresDeApi.js';
import { atributosCampo, BOTON_PRIMARIO, CONTROL } from '../formularios/atributos.js';
import {
  campoDelFormulario,
  esquemaPregunta,
  MAXIMO_OPCIONES,
  MINIMO_OPCIONES,
  valoresDePregunta,
} from '../formularios/esquemaPregunta.js';
import { BOTON_NEUTRO } from './botonesPregunta.js';
import { AvisoFormulario, CampoFormulario } from './CampoFormulario.jsx';

const ID_CORRECTA = 'pregunta-correcta';

// Sin `pregunta` crea una nueva; con `pregunta` la edita. `alEnviar` recibe
// `{ enunciado, opciones, indiceCorrecto }` y, si falla, el error se pinta aquí.
export function FormularioPregunta({ pregunta, alEnviar, alCancelar }) {
  const [errorGeneral, setErrorGeneral] = useState(null);
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    getValues,
    control,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(esquemaPregunta),
    defaultValues: valoresDePregunta(pregunta),
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'opciones' });
  const indiceCorrecto = useWatch({ control, name: 'indiceCorrecto' });
  const errorOpciones = errors.opciones?.root?.message ?? errors.opciones?.message;

  function marcar(indice) {
    setValue('indiceCorrecto', indice, { shouldValidate: Boolean(errors.indiceCorrecto) });
  }

  function quitar(indice) {
    const marcada = getValues('indiceCorrecto');
    remove(indice);
    if (marcada === indice) setValue('indiceCorrecto', null);
    else if (marcada !== null && marcada > indice) setValue('indiceCorrecto', marcada - 1);
  }

  async function enviar(datos) {
    setErrorGeneral(null);
    try {
      await alEnviar(datos);
    } catch (error) {
      const opciones = getValues('opciones').map((_, indice) => `opciones.${indice}.texto`);
      setErrorGeneral(
        aplicarErroresDeApi(error, setError, {
          campos: ['enunciado', 'opciones', 'indiceCorrecto', ...opciones],
          traducirCampo: campoDelFormulario,
        }),
      );
    }
  }

  return (
    <form
      noValidate
      aria-label={pregunta ? 'Editar pregunta' : 'Nueva pregunta'}
      onSubmit={handleSubmit(enviar)}
      className="flex flex-col gap-4 rounded-lg border border-slate-300 bg-slate-50 p-3 sm:p-4"
    >
      {errorGeneral && <AvisoFormulario tipo="error">{errorGeneral}</AvisoFormulario>}
      {pregunta && (
        <AvisoFormulario tipo="info">
          Por seguridad no mostramos cuál es la respuesta correcta: márcala de nuevo para guardar.
        </AvisoFormulario>
      )}

      <CampoFormulario
        id="pregunta-enunciado"
        etiqueta="Enunciado"
        error={errors.enunciado?.message}
      >
        <textarea
          rows={3}
          {...atributosCampo('pregunta-enunciado', errors.enunciado)}
          {...register('enunciado')}
          className={`${CONTROL} py-2`}
        />
      </CampoFormulario>

      <fieldset
        className="flex min-w-0 flex-col gap-2"
        aria-describedby={errors.indiceCorrecto ? `${ID_CORRECTA}-error` : undefined}
      >
        <legend className="mb-1 text-sm font-medium text-slate-700">
          Opciones ({MINIMO_OPCIONES} a {MAXIMO_OPCIONES}); marca la correcta
        </legend>
        {fields.map((campo, indice) => {
          const error = errors.opciones?.[indice]?.texto?.message;
          const id = `pregunta-opcion-${indice}`;
          return (
            <div key={campo.id} className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                {/* El radio mide 20 px; el `label` amplía a 44 px el área que lo marca. */}
                <label className="flex size-11 shrink-0 cursor-pointer items-center justify-center">
                  <input
                    type="radio"
                    name={ID_CORRECTA}
                    checked={indiceCorrecto === indice}
                    onChange={() => marcar(indice)}
                    aria-label={`Marcar la opción ${indice + 1} como correcta`}
                    className="size-5 accent-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                  />
                </label>
                <label htmlFor={id} className="sr-only">
                  Opción {indice + 1}
                </label>
                <input
                  type="text"
                  {...atributosCampo(id, error)}
                  {...register(`opciones.${indice}.texto`)}
                  className={`${CONTROL} min-h-11 min-w-0 flex-1`}
                />
                <button
                  type="button"
                  className={BOTON_NEUTRO}
                  aria-label={`Quitar la opción ${indice + 1}`}
                  disabled={fields.length <= MINIMO_OPCIONES}
                  onClick={() => quitar(indice)}
                >
                  Quitar
                </button>
              </div>
              {error && (
                <p id={`${id}-error`} className="text-sm text-red-700">
                  {error}
                </p>
              )}
            </div>
          );
        })}
        {errorOpciones && <p className="text-sm text-red-700">{errorOpciones}</p>}
        {errors.indiceCorrecto && (
          <p id={`${ID_CORRECTA}-error`} className="text-sm text-red-700">
            {errors.indiceCorrecto.message}
          </p>
        )}
        <div>
          <button
            type="button"
            className={BOTON_NEUTRO}
            disabled={fields.length >= MAXIMO_OPCIONES}
            onClick={() => append({ texto: '' })}
          >
            Agregar opción
          </button>
        </div>
      </fieldset>

      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={isSubmitting} className={BOTON_PRIMARIO}>
          {pregunta ? 'Guardar pregunta' : 'Crear pregunta'}
        </button>
        <button type="button" className={BOTON_NEUTRO} disabled={isSubmitting} onClick={alCancelar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
