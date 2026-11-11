module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        'progresos',
        {
          id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
          inscripcion_id: { type: Sequelize.INTEGER, allowNull: false },
          leccion_id: { type: Sequelize.INTEGER, allowNull: false },
          completada: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
          intentos: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
          mejor_nota: { type: Sequelize.INTEGER, allowNull: true },
          actualizado_en: {
            type: Sequelize.DATE,
            allowNull: false,
            defaultValue: Sequelize.fn('now'),
          },
        },
        { transaction },
      );
      await queryInterface.sequelize.query(
        `ALTER TABLE progresos
           ADD CONSTRAINT progresos_inscripcion_fk FOREIGN KEY (inscripcion_id)
             REFERENCES inscripciones (id) ON DELETE CASCADE,
           ADD CONSTRAINT progresos_leccion_fk FOREIGN KEY (leccion_id)
             REFERENCES lecciones (id) ON DELETE RESTRICT,
           ADD CONSTRAINT progresos_inscripcion_leccion_unico UNIQUE (inscripcion_id, leccion_id),
           ADD CONSTRAINT progresos_intentos_rango CHECK (intentos BETWEEN 0 AND 3),
           ADD CONSTRAINT progresos_mejor_nota_rango CHECK (mejor_nota BETWEEN 0 AND 100)`,
        { transaction },
      );
      await queryInterface.sequelize.query(
        'CREATE INDEX progresos_leccion_id_idx ON progresos (leccion_id)',
        { transaction },
      );
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.dropTable('progresos', { transaction });
    });
  },
};
