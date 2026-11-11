module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        'usuarios',
        {
          id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
          nombre: { type: Sequelize.STRING(80), allowNull: false },
          email: { type: Sequelize.STRING(254), allowNull: false },
          password_hash: { type: Sequelize.STRING(255), allowNull: false },
          rol: { type: Sequelize.STRING(20), allowNull: false },
          creado_en: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('now') },
        },
        { transaction },
      );
      await queryInterface.sequelize.query(
        `ALTER TABLE usuarios
           ADD CONSTRAINT usuarios_email_unico UNIQUE (email),
           ADD CONSTRAINT usuarios_email_minusculas CHECK (email = lower(email)),
           ADD CONSTRAINT usuarios_rol_valido CHECK (rol IN ('estudiante', 'instructor'))`,
        { transaction },
      );
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.dropTable('usuarios', { transaction });
    });
  },
};
