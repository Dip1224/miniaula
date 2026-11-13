import { useCallback, useEffect, useEffectEvent, useState } from 'react';

function mismasDependencias(a, b) {
  return a.length === b.length && a.every((valor, i) => Object.is(valor, b[i]));
}

// Carga datos remotos con `cargar` (una función que devuelve una promesa) y vuelve a
// cargar cuando cambian `dependencias` o al llamar a `recargar`. Cada pedido tiene un
// número: la respuesta de un pedido que ya no es el último se descarta.
export function useFetch(cargar, dependencias) {
  const [estado, setEstado] = useState(() => ({
    dependencias,
    pedido: 0,
    datos: null,
    error: null,
    cargando: true,
  }));

  let actual = estado;
  if (!mismasDependencias(estado.dependencias, dependencias)) {
    actual = { ...estado, dependencias, pedido: estado.pedido + 1, error: null, cargando: true };
    setEstado(actual);
  }

  const ejecutar = useEffectEvent(() => cargar());
  const { pedido } = actual;

  useEffect(() => {
    let vigente = true;
    // El ejecutor corre en el acto; si `cargar` lanza, la promesa queda rechazada.
    new Promise((resolver) => resolver(ejecutar())).then(
      (datos) => {
        if (vigente) setEstado((previo) => ({ ...previo, datos, error: null, cargando: false }));
      },
      (error) => {
        if (vigente) setEstado((previo) => ({ ...previo, error, cargando: false }));
      },
    );
    return () => {
      vigente = false;
    };
  }, [pedido]);

  const recargar = useCallback(() => {
    setEstado((previo) => ({ ...previo, pedido: previo.pedido + 1, error: null, cargando: true }));
  }, []);

  return { datos: actual.datos, error: actual.error, cargando: actual.cargando, recargar };
}
