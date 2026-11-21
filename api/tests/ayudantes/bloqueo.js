const ESPERA_MAXIMA_MS = 5000;

// Pruebas de concurrencia deterministas: una transacción del test toma el bloqueo del curso, la
// petición queda esperando (se confirma con pg_blocking_pids) y recién entonces se confirma.
export function crearAyudantesDeBloqueo(modelos) {
  const { sequelize } = modelos.Curso;

  async function sesionDe(transaction) {
    const [[{ pid }]] = await sequelize.query('SELECT pg_backend_pid() AS pid', { transaction });
    return pid;
  }

  // Cuenta la cola entera detrás de `pid`: con dos peticiones sobre la misma fila, la segunda no espera a `pid` sino a
  // la primera (que tiene el turno de la fila), así que se sigue la cadena de pg_blocking_pids.
  async function esperarBloqueadoPor(pid, cuantas = 1) {
    const limite = Date.now() + ESPERA_MAXIMA_MS;
    while (Date.now() < limite) {
      const [[{ esperando }]] = await sequelize.query(
        `WITH RECURSIVE cola AS (
           SELECT pid FROM pg_stat_activity WHERE :pid = ANY(pg_blocking_pids(pid))
           UNION
           SELECT a.pid FROM pg_stat_activity AS a JOIN cola ON cola.pid = ANY(pg_blocking_pids(a.pid))
         )
         SELECT COUNT(*)::int AS esperando FROM cola`,
        { replacements: { pid } },
      );
      if (esperando >= cuantas) {
        return;
      }
      await new Promise((resolver) => setTimeout(resolver, 20));
    }
    throw new Error(
      `Menos de ${cuantas} sesiones esperaron el bloqueo de la sesión ${pid} en ${ESPERA_MAXIMA_MS} ms`,
    );
  }

  async function mientrasBloqueaElCurso(curso, cambios, peticion, { esperando = 1 } = {}) {
    const transaccion = await sequelize.transaction();
    let pendiente;
    try {
      const pid = await sesionDe(transaccion);
      await modelos.Curso.findByPk(curso.id, {
        transaction: transaccion,
        lock: transaccion.LOCK.UPDATE,
      });
      await cambios(transaccion);
      pendiente = peticion().then((r) => r);
      await esperarBloqueadoPor(pid, esperando);
      await transaccion.commit();
    } catch (error) {
      if (!transaccion.finished) {
        await transaccion.rollback();
      }
      await pendiente?.catch(() => {});
      throw error;
    }
    return pendiente;
  }

  return { sesionDe, esperarBloqueadoPor, mientrasBloqueaElCurso };
}
