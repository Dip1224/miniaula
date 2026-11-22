import { useRef, useState } from 'react';
import { BOTON_PRIMARIO } from '../formularios/atributos.js';
import { interpretarErrorDeApi } from '../formularios/erroresDeApi.js';
import { cantidad } from '../utils/formato.js';
import { BOTON_SECUNDARIO } from './estilos.js';
import { ResultadoIntento } from './ResultadoIntento.jsx';

const MENSAJE_GENERICO = 'Ocurrió un error inesperado';

// Mensaje principal del error y, si la API rechazó el envío por validación, sus detalles.
function errorDelEnvio(error) {
  const cuerpo = error?.response?.data?.error;
  if (!cuerpo) return { mensaje: interpretarErrorDeApi(error).general, detalles: [] };
  const detalles =
    error.response.status === 400 && Array.isArray(cuerpo.details)
      ? cuerpo.details.map((detalle) => detalle?.mensaje).filter(Boolean)
      : [];
  return { mensaje: cuerpo.message ?? MENSAJE_GENERICO, detalles };
}

function Aviso({ children }) {
  return (
    <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm break-words text-slate-700">
      {children}
    </p>
  );
}

function SinIntentos({ leccion }) {
  const { mejorNota, aprobado, intentos } = leccion;
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm break-words text-slate-700">
      <p className="font-semibold text-slate-900">
        Ya usaste tus {cantidad(intentos, 'intento', 'intentos')} en este cuestionario.
      </p>
      <p>
        {mejorNota === null ? 'No tienes una nota registrada.' : `Tu mejor nota fue ${mejorNota}.`}{' '}
        {aprobado ? 'Aprobaste el cuestionario.' : 'No aprobaste el cuestionario.'}
      </p>
    </div>
  );
}

function Pregunta({ pregunta, numero, elegida, deshabilitada, alElegir }) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-2 rounded-lg border border-slate-200 p-3 sm:p-4">
      <legend className="px-1 text-base font-semibold break-words text-slate-900">
        <span className="text-slate-500 tabular-nums">{numero}.</span> {pregunta.enunciado}
      </legend>
      {pregunta.opciones.map((opcion, indice) => (
        <label
          key={indice}
          className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 text-base break-words text-slate-800 hover:bg-slate-50 has-checked:bg-slate-100"
        >
          <input
            type="radio"
            name={`pregunta-${pregunta.id}`}
            value={indice}
            checked={elegida === indice}
            disabled={deshabilitada}
            onChange={() => alElegir(indice)}
            className="size-5 shrink-0 accent-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
          />
          <span className="min-w-0">{opcion}</span>
        </label>
      ))}
    </fieldset>
  );
}

// Cuestionario del estudiante. No conoce la API: `enviar(respuestas)` hace la llamada y
// `alRendir(resultado)` avisa al padre para que recargue sus datos.
export function Cuestionario({ leccion, enviar, alRendir }) {
  const [respuestas, setRespuestas] = useState({});
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);
  const [intento, setIntento] = useState(null);
  // Dos clics seguidos pueden llegar antes de que el botón se vea deshabilitado.
  const enviandoRef = useRef(false);

  const { preguntas } = leccion;
  // El último intento solo vale para esta lección; si el padre cambia de lección, se ignora.
  const vigente = intento?.leccionId === leccion.id ? intento : null;
  const restantes = vigente
    ? Math.min(leccion.intentosRestantes, vigente.resultado.intentosRestantes)
    : leccion.intentosRestantes;
  const completo = preguntas.every((pregunta) => respuestas[pregunta.id] !== undefined);

  if (vigente?.visible) {
    return (
      <div className="flex flex-col gap-4">
        <ResultadoIntento resultado={vigente.resultado} />
        {vigente.resultado.intentosRestantes > 0 && (
          <div>
            <button
              type="button"
              className={BOTON_SECUNDARIO}
              onClick={() => {
                setRespuestas({});
                setError(null);
                setIntento({ ...vigente, visible: false });
              }}
            >
              Volver a intentar
            </button>
          </div>
        )}
      </div>
    );
  }

  if (preguntas.length === 0) {
    return <Aviso>Este cuestionario todavía no tiene preguntas.</Aviso>;
  }

  if (restantes <= 0) {
    return <SinIntentos leccion={leccion} />;
  }

  async function alEnviar(evento) {
    evento.preventDefault();
    if (enviandoRef.current || !completo) return;
    enviandoRef.current = true;
    setEnviando(true);
    setError(null);
    try {
      const resultado = await enviar(
        preguntas.map((pregunta) => ({ preguntaId: pregunta.id, indice: respuestas[pregunta.id] })),
      );
      setIntento({ leccionId: leccion.id, resultado, visible: true });
      alRendir?.(resultado);
    } catch (falla) {
      setError(errorDelEnvio(falla));
    } finally {
      enviandoRef.current = false;
      setEnviando(false);
    }
  }

  return (
    <form
      noValidate
      aria-label={`Cuestionario: ${leccion.titulo}`}
      onSubmit={alEnviar}
      className="flex flex-col gap-4"
    >
      <p className="text-sm text-slate-600">
        Nota mínima para aprobar:{' '}
        <span className="font-medium text-slate-800">{leccion.notaMinima}</span>.{' '}
        {restantes === 1 ? 'Te queda' : 'Te quedan'} {cantidad(restantes, 'intento', 'intentos')}.
        {leccion.mejorNota !== null && ` Tu mejor nota hasta ahora: ${leccion.mejorNota}.`}
      </p>

      {preguntas.map((pregunta, indice) => (
        <Pregunta
          key={pregunta.id}
          pregunta={pregunta}
          numero={indice + 1}
          elegida={respuestas[pregunta.id]}
          deshabilitada={enviando}
          alElegir={(elegida) =>
            setRespuestas((actuales) => ({ ...actuales, [pregunta.id]: elegida }))
          }
        />
      ))}

      {error && (
        <div
          role="alert"
          className="flex flex-col gap-1 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm break-words text-red-800"
        >
          <p className="font-medium">{error.mensaje}</p>
          {error.detalles.length > 0 && (
            <ul className="list-disc pl-6">
              {error.detalles.map((detalle, indice) => (
                <li key={indice}>{detalle}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div>
        <button type="submit" className={BOTON_PRIMARIO} disabled={!completo || enviando}>
          {enviando ? 'Enviando…' : 'Enviar respuestas'}
        </button>
      </div>
    </form>
  );
}
