import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { AvisoFormulario, CampoFormulario } from '../components/CampoFormulario.jsx';
import { aplicarErroresDeApi } from '../formularios/erroresDeApi.js';
import { BOTON_PRIMARIO, CONTROL, atributosCampo } from '../formularios/atributos.js';
import { datosDePerfil, esquemaPerfil } from '../formularios/esquemasAuth.js';
import { useAuth } from '../hooks/useAuth.js';
import { actualizarPerfil } from '../services/auth.js';
import { ETIQUETAS_ROL } from '../utils/catalogos.js';

function valoresDe(usuario) {
  return { nombre: usuario.nombre, passwordActual: '', passwordNueva: '' };
}

export default function Perfil() {
  const { usuario, actualizarUsuario } = useAuth();
  const [errorGeneral, setErrorGeneral] = useState(null);
  const [guardado, setGuardado] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(esquemaPerfil), defaultValues: valoresDe(usuario) });

  async function enviar(valores) {
    setErrorGeneral(null);
    setGuardado(false);
    try {
      const actualizado = await actualizarPerfil(datosDePerfil(valores));
      actualizarUsuario(actualizado);
      reset(valoresDe(actualizado));
      setGuardado(true);
    } catch (error) {
      setErrorGeneral(
        aplicarErroresDeApi(error, setError, {
          campos: ['nombre', 'passwordActual', 'passwordNueva'],
          camposPorCodigo: { PASSWORD_ACTUAL_INCORRECTA: 'passwordActual' },
        }),
      );
    }
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 py-6 sm:py-10">
      <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Mi perfil</h1>
      <p className="mt-2 text-sm break-words text-slate-600">
        {usuario.email} · {ETIQUETAS_ROL[usuario.rol]}
      </p>
      <form noValidate onSubmit={handleSubmit(enviar)} className="mt-6 flex flex-col gap-4">
        {guardado && <AvisoFormulario tipo="ok">Perfil actualizado.</AvisoFormulario>}
        {errorGeneral && <AvisoFormulario tipo="error">{errorGeneral}</AvisoFormulario>}

        <CampoFormulario id="perfil-nombre" etiqueta="Nombre" error={errors.nombre?.message}>
          <input
            type="text"
            autoComplete="name"
            {...atributosCampo('perfil-nombre', errors.nombre)}
            {...register('nombre')}
            className={`${CONTROL} min-h-11`}
          />
        </CampoFormulario>

        <fieldset className="flex flex-col gap-4">
          <legend className="mb-4 text-sm text-slate-600">
            Para cambiar la contraseña, completa estos dos campos.
          </legend>

          <CampoFormulario
            id="perfil-passwordActual"
            etiqueta="Contraseña actual"
            error={errors.passwordActual?.message}
          >
            <input
              type="password"
              autoComplete="current-password"
              {...atributosCampo('perfil-passwordActual', errors.passwordActual)}
              {...register('passwordActual')}
              className={`${CONTROL} min-h-11`}
            />
          </CampoFormulario>

          <CampoFormulario
            id="perfil-passwordNueva"
            etiqueta="Contraseña nueva (mínimo 8 caracteres)"
            error={errors.passwordNueva?.message}
          >
            <input
              type="password"
              autoComplete="new-password"
              {...atributosCampo('perfil-passwordNueva', errors.passwordNueva)}
              {...register('passwordNueva')}
              className={`${CONTROL} min-h-11`}
            />
          </CampoFormulario>
        </fieldset>

        <div>
          <button type="submit" disabled={isSubmitting} className={BOTON_PRIMARIO}>
            {isSubmitting ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </div>
      </form>
    </main>
  );
}
