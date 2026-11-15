import { errorNoEncontrado, MENSAJE_CURSO_NO_ENCONTRADO } from '../../errors/recursos.js';
import { aOffset, respuestaPaginada } from '../../utils/paginacion.js';
import { serializarCursoCatalogo, serializarCursoDetalle } from '../../utils/serializadores.js';
import { crearRepositorioCatalogo } from './catalogo.repository.js';

export function crearServicioCatalogo(modelos) {
  const catalogo = crearRepositorioCatalogo(modelos);

  return {
    async listar({ page, limit, categoria, q }) {
      const [filas, total] = await catalogo.listarPublicados({
        categoria,
        q,
        ...aOffset({ page, limit }),
      });
      return respuestaPaginada(filas.map(serializarCursoCatalogo), total, { page, limit });
    },

    async detalle(id) {
      const curso = await catalogo.buscarVisible(id);
      if (!curso) {
        throw errorNoEncontrado(MENSAJE_CURSO_NO_ENCONTRADO);
      }
      return serializarCursoDetalle(curso, await catalogo.temario(id));
    },
  };
}
