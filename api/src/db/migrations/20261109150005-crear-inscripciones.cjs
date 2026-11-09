module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        'inscripciones',
        {
          id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
          estudiante_id: { type: Sequelize.INTEGER, allowNull: false },
          curso_id: { type: Sequelize.INTEGER, allowNull: false },
          fecha_inscripcion: {
            type: Sequelize.DATE,
            allowNull: false,
            defaultValue: Sequelize.fn('now'),
          },
          completado: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
        },
        { transaction },
      );
      await queryInterface.sequelize.query(
        `ALTER TABLE inscripciones
           ADD CONSTRAINT inscripciones_estudiante_fk FOREIGN KEY (estudiante_id)
             REFERENCES usuarios (id) ON DELETE RESTRICT,
           ADD CONSTRAINT inscripciones_curso_fk FOREIGN KEY (curso_id)
             REFERENCES cursos (id) ON DELETE RESTRICT,
           ADD CONSTRAINT inscripciones_estudiante_curso_unico UNIQUE (estudiante_id, curso_id)`,
        { transaction },
      );
      await queryInterface.sequelize.query(
        'CREATE INDEX inscripciones_curso_id_idx ON inscripciones (curso_id)',
        { transaction },
      );
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.dropTable('inscripciones', { transaction });
    });
  },
};
