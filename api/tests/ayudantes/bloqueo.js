const ESPERA_MAXIMA_MS = 5000;

// Pruebas de concurrencia deterministas: una transacción del test toma el bloqueo del curso, la
// petición queda esperando (se confirma con pg_blocking_pids) y recién entonces se confirma.
export function crearAyudantesDeBloqueo(modelos) {
  const { sequelize } = modelos.Curso;

  async function sesionDe(transaction) {
    const [[{ pid }]] = await sequelize.query('SELECT pg_backend_pid() AS pid', { transaction });
    return pid;
  }

  async function esperarBloqueadoPor(pid) {
    const limite = Date.now() + ESPERA_MAXIMA_MS;
    while (Date.now() < limite) {
      const [[{ esperando }]] = await sequelize.query(
        'SELECT COUNT(*)::int AS esperando FROM pg_stat_activity WHERE :pid = ANY(pg_blocking_pids(pid))',
        { replacements: { pid } },
      );
      if (esperando > 0) {
        return;
      }
      await new Promise((resolver) => setTimeout(resolver, 20));
    }
    throw new Error(
      `Ninguna sesión esperó el bloqueo de la sesión ${pid} en ${ESPERA_MAXIMA_MS} ms`,
    );
  }

  async function mientrasBloqueaElCurso(curso, cambios, peticion) {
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
      await esperarBloqueadoPor(pid);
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
