import { useState } from 'react';
import { buscarProgreso } from '../services/aprendizaje.js';
import { useFetch } from './useFetch.js';

// Si el estudiante ya está inscrito en `cursoId` y su progreso (el de `GET /cursos/:id/progreso`;
// `null` si no está inscrito). Solo consulta a la API cuando el usuario es estudiante; para el
// invitado y el instructor no pide nada. `marcarInscrito` lo llama la pantalla cuando acaba de
// inscribirse (201) o la API dijo que ya lo estaba (409): recarga para traer el progreso.
export function useInscripcionEnCurso(cursoId, usuario) {
  const aplica = usuario?.rol === 'estudiante';
  const { datos, error, cargando, recargar } = useFetch(
    () => (aplica ? buscarProgreso(cursoId) : null),
    [cursoId, usuario?.id, aplica],
  );
  const [marcado, setMarcado] = useState(false);

  return {
    inscrito: marcado || Boolean(datos),
    progreso: datos ?? null,
    cargando: aplica && cargando,
    error: aplica ? error : null,
    recargar,
    marcarInscrito: () => {
      setMarcado(true);
      recargar();
    },
  };
}
