const bcrypt = require('bcrypt');

const CONTRASENA_DE_PRUEBA = 'MiniAula2026!';
const COSTO_BCRYPT = 10;

async function hayUsuarios(queryInterface) {
  const [filas] = await queryInterface.sequelize.query(
    'SELECT EXISTS (SELECT 1 FROM usuarios) AS hay',
  );
  return filas[0].hay;
}

module.exports = {
  async up(queryInterface) {
    if (await hayUsuarios(queryInterface)) {
      return;
    }

    const passwordHash = await bcrypt.hash(CONTRASENA_DE_PRUEBA, COSTO_BCRYPT);

    await queryInterface.bulkInsert('usuarios', [
      {
        nombre: 'Ana Instructora',
        email: 'instructor@miniaula.test',
        password_hash: passwordHash,
        rol: 'instructor',
      },
      {
        nombre: 'Beto Estudiante',
        email: 'estudiante@miniaula.test',
        password_hash: passwordHash,
        rol: 'estudiante',
      },
    ]);
  },

  async down() {},
};
