import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { aplicarErroresDeApi } from '../formularios/erroresDeApi.js';
import { atributosCampo, BOTON_PRIMARIO, CONTROL } from '../formularios/atributos.js';
import { AvisoFormulario, CampoFormulario } from './CampoFormulario.jsx';

const MENSAJE_NOTA = 'La nota mínima es un número entero de 0 a 100';

// Ayuda de UI: la misma regla que valida la API (la nota de un cuestionario nunca es nula).
const esquemaNota = z.object({
  notaMinima: z
    .number({ error: MENSAJE_NOTA })
    .int({ error: MENSAJE_NOTA })
    .min(0, { error: MENSAJE_NOTA })
    .max(100, { error: MENSAJE_NOTA }),
});

// `alGuardar(notaMinima)` guarda; si falla, el error se pinta aquí. Con `bloqueada` (alguien
// ya rindió el cuestionario) el campo queda de solo lectura y no se puede enviar.
export function FormularioNotaMinima({ notaMinima, bloqueada, alGuardar }) {
  const [errorGeneral, setErrorGeneral] = useState(null);
  const [guardada, setGuardada] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(esquemaNota), defaultValues: { notaMinima } });

  async function enviar(datos) {
    setErrorGeneral(null);
    setGuardada(false);
    try {
      await alGuardar(datos.notaMinima);
      setGuardada(true);
    } catch (error) {
      setErrorGeneral(aplicarErroresDeApi(error, setError, { campos: ['notaMinima'] }));
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit(enviar)} className="flex flex-col gap-3">
      {errorGeneral && <AvisoFormulario tipo="error">{errorGeneral}</AvisoFormulario>}
      {guardada && <AvisoFormulario tipo="ok">Nota mínima guardada.</AvisoFormulario>}
      <CampoFormulario
        id="nota-minima"
        etiqueta="Nota mínima para aprobar (0 a 100)"
        error={errors.notaMinima?.message}
      >
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={100}
          step={1}
          readOnly={bloqueada}
          {...atributosCampo('nota-minima', errors.notaMinima)}
          {...register('notaMinima', { valueAsNumber: true })}
          className={`${CONTROL} min-h-11 read-only:bg-slate-100 sm:max-w-40`}
        />
      </CampoFormulario>
      <div>
        <button type="submit" disabled={isSubmitting || bloqueada} className={BOTON_PRIMARIO}>
          Guardar nota
        </button>
      </div>
    </form>
  );
}
