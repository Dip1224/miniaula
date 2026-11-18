function acotar(porcentaje) {
  return Math.min(100, Math.max(0, Number(porcentaje) || 0));
}

// Barra de avance de 0 a 100. El texto con el número lo pone quien la usa.
export function BarraProgreso({ porcentaje, etiqueta = 'Avance del curso' }) {
  const valor = acotar(porcentaje);
  return (
    <div
      role="progressbar"
      aria-label={etiqueta}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={valor}
      className="h-2 w-full overflow-hidden rounded-full bg-slate-200"
    >
      <div className="h-full rounded-full bg-blue-600" style={{ width: `${valor}%` }} />
    </div>
  );
}
