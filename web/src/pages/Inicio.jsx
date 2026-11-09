import { useEffect, useState } from 'react';
import { obtenerSalud } from '../services/salud.js';

const ESTILOS = {
  cargando: 'border-slate-200 bg-slate-50 text-slate-700',
  ok: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  error: 'border-red-200 bg-red-50 text-red-800',
};

function textoDelEstado(estado) {
  if (estado.tipo === 'cargando') return 'Comprobando la API…';
  if (estado.tipo === 'ok') return 'API OK';
  return `No se pudo conectar con la API: ${estado.mensaje}`;
}

export default function Inicio() {
  const [estado, setEstado] = useState({ tipo: 'cargando' });

  useEffect(() => {
    let activo = true;

    obtenerSalud()
      .then(() => {
        if (activo) setEstado({ tipo: 'ok' });
      })
      .catch((error) => {
        if (activo) setEstado({ tipo: 'error', mensaje: error.message });
      });

    return () => {
      activo = false;
    };
  }, []);

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">MiniAula</h1>
      <p
        role="status"
        aria-live="polite"
        className={`mt-6 rounded-lg border px-4 py-3 text-sm break-words sm:text-base ${ESTILOS[estado.tipo]}`}
      >
        {textoDelEstado(estado)}
      </p>
    </main>
  );
}
