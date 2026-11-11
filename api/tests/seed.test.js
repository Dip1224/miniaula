import bcrypt from 'bcrypt';
import { Sequelize } from 'sequelize';
import { afterAll, describe, expect, it } from 'vitest';
import seeder from '../src/db/seeders/20261109160001-usuarios-minimos.cjs';

const sequelize = new Sequelize(process.env.DATABASE_URL, { logging: false });
const queryInterface = sequelize.getQueryInterface();

afterAll(async () => {
  await sequelize.close();
});

async function usuarios() {
  const [filas] = await sequelize.query(
    'SELECT email, rol, password_hash FROM usuarios ORDER BY email',
  );
  return filas;
}

describe('seed mínimo', () => {
  it('con la base vacía crea un instructor y un estudiante', async () => {
    await seeder.up(queryInterface, Sequelize);

    const filas = await usuarios();
    expect(filas.map(({ email, rol }) => ({ email, rol }))).toEqual([
      { email: 'estudiante@miniaula.test', rol: 'estudiante' },
      { email: 'instructor@miniaula.test', rol: 'instructor' },
    ]);
  });

  it('correrlo dos veces no duplica usuarios', async () => {
    await seeder.up(queryInterface, Sequelize);
    await seeder.up(queryInterface, Sequelize);

    expect(await usuarios()).toHaveLength(2);
  });

  it('con un usuario previo no inserta nada', async () => {
    await sequelize.query(
      "INSERT INTO usuarios (nombre, email, password_hash, rol) VALUES ('Otra', 'otra@miniaula.test', 'hash', 'estudiante')",
    );

    await seeder.up(queryInterface, Sequelize);

    expect((await usuarios()).map((fila) => fila.email)).toEqual(['otra@miniaula.test']);
  });

  it('guarda la contraseña con bcrypt y no en texto plano', async () => {
    await seeder.up(queryInterface, Sequelize);

    const [instructor] = (await usuarios()).filter((fila) => fila.rol === 'instructor');
    expect(instructor.password_hash).toMatch(/^\$2[aby]\$10\$/);
    expect(await bcrypt.compare('MiniAula2026!', instructor.password_hash)).toBe(true);
  });

  it('revertirlo no borra a nadie', async () => {
    await seeder.up(queryInterface, Sequelize);

    await seeder.down(queryInterface, Sequelize);

    expect(await usuarios()).toHaveLength(2);
  });
});
