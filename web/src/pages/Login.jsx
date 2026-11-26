import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation } from 'react-router';
import { AvisoFormulario, CampoFormulario } from '../components/CampoFormulario.jsx';
import { aplicarErroresDeApi } from '../formularios/erroresDeApi.js';
import { BOTON_PRIMARIO, CONTROL, ENLACE, atributosCampo } from '../formularios/atributos.js';
import { esquemaLogin } from '../formularios/esquemasAuth.js';
import { useEntrar } from '../hooks/useEntrar.js';
import { login } from '../services/auth.js';

export default function Login() {
  const entrar = useEntrar();
  const { state } = useLocation();
  const [errorGeneral, setErrorGeneral] = useState(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(esquemaLogin), defaultValues: { email: '', password: '' } });

  async function enviar(datos) {
    setErrorGeneral(null);
    try {
      entrar(await login(datos));
    } catch (error) {
      setErrorGeneral(aplicarErroresDeApi(error, setError, { campos: ['email', 'password'] }));
    }
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 py-6 sm:py-10">
      <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Ingresar</h1>
      <form noValidate onSubmit={handleSubmit(enviar)} className="mt-6 flex flex-col gap-4">
        {state?.motivo === 'expirada' && (
          <AvisoFormulario tipo="info">Tu sesión expiró. Ingresa de nuevo.</AvisoFormulario>
        )}
        {errorGeneral && <AvisoFormulario tipo="error">{errorGeneral}</AvisoFormulario>}

        <CampoFormulario id="login-email" etiqueta="Email" error={errors.email?.message}>
          <input
            type="email"
            autoComplete="email"
            {...atributosCampo('login-email', errors.email)}
            {...register('email')}
            className={`${CONTROL} min-h-11`}
          />
        </CampoFormulario>

        <CampoFormulario id="login-password" etiqueta="Contraseña" error={errors.password?.message}>
          <input
            type="password"
            autoComplete="current-password"
            {...atributosCampo('login-password', errors.password)}
            {...register('password')}
            className={`${CONTROL} min-h-11`}
          />
        </CampoFormulario>

        <div>
          <button type="submit" disabled={isSubmitting} className={BOTON_PRIMARIO}>
            {isSubmitting ? 'Ingresando…' : 'Ingresar'}
          </button>
        </div>
      </form>
      <p className="mt-6 text-sm text-slate-600">
        ¿No tienes cuenta?{' '}
        <Link to="/registro" className={ENLACE}>
          Crea una
        </Link>
      </p>
    </main>
  );
}
