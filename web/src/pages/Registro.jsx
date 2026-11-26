import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { AvisoFormulario, CampoFormulario } from '../components/CampoFormulario.jsx';
import { aplicarErroresDeApi } from '../formularios/erroresDeApi.js';
import { BOTON_PRIMARIO, CONTROL, ENLACE, atributosCampo } from '../formularios/atributos.js';
import { esquemaRegistro } from '../formularios/esquemasAuth.js';
import { useEntrar } from '../hooks/useEntrar.js';
import { registrar } from '../services/auth.js';
import { ETIQUETAS_ROL, ROLES } from '../utils/catalogos.js';

const VALORES_INICIALES = { nombre: '', email: '', password: '', rol: '' };
const CAMPOS = Object.keys(VALORES_INICIALES);

export default function Registro() {
  const entrar = useEntrar();
  const [errorGeneral, setErrorGeneral] = useState(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(esquemaRegistro), defaultValues: VALORES_INICIALES });

  async function enviar(datos) {
    setErrorGeneral(null);
    try {
      entrar(await registrar(datos));
    } catch (error) {
      setErrorGeneral(
        aplicarErroresDeApi(error, setError, {
          campos: CAMPOS,
          camposPorCodigo: { EMAIL_DUPLICADO: 'email' },
        }),
      );
    }
  }

  return (
    <main className="mx-auto w-full max-w-md px-4 py-6 sm:py-10">
      <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Crear cuenta</h1>
      <form noValidate onSubmit={handleSubmit(enviar)} className="mt-6 flex flex-col gap-4">
        {errorGeneral && <AvisoFormulario tipo="error">{errorGeneral}</AvisoFormulario>}

        <CampoFormulario id="registro-nombre" etiqueta="Nombre" error={errors.nombre?.message}>
          <input
            type="text"
            autoComplete="name"
            {...atributosCampo('registro-nombre', errors.nombre)}
            {...register('nombre')}
            className={`${CONTROL} min-h-11`}
          />
        </CampoFormulario>

        <CampoFormulario id="registro-email" etiqueta="Email" error={errors.email?.message}>
          <input
            type="email"
            autoComplete="email"
            {...atributosCampo('registro-email', errors.email)}
            {...register('email')}
            className={`${CONTROL} min-h-11`}
          />
        </CampoFormulario>

        <CampoFormulario
          id="registro-password"
          etiqueta="Contraseña (mínimo 8 caracteres)"
          error={errors.password?.message}
        >
          <input
            type="password"
            autoComplete="new-password"
            {...atributosCampo('registro-password', errors.password)}
            {...register('password')}
            className={`${CONTROL} min-h-11`}
          />
        </CampoFormulario>

        <CampoFormulario id="registro-rol" etiqueta="Rol" error={errors.rol?.message}>
          <select
            {...atributosCampo('registro-rol', errors.rol)}
            {...register('rol')}
            className={`${CONTROL} min-h-11`}
          >
            <option value="">Elige un rol</option>
            {ROLES.map((valor) => (
              <option key={valor} value={valor}>
                {ETIQUETAS_ROL[valor]}
              </option>
            ))}
          </select>
        </CampoFormulario>

        <div>
          <button type="submit" disabled={isSubmitting} className={BOTON_PRIMARIO}>
            {isSubmitting ? 'Creando cuenta…' : 'Crear cuenta'}
          </button>
        </div>
      </form>
      <p className="mt-6 text-sm text-slate-600">
        ¿Ya tienes cuenta?{' '}
        <Link to="/login" className={ENLACE}>
          Ingresa
        </Link>
      </p>
    </main>
  );
}
