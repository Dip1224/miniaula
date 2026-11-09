module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        'cursos',
        {
          id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
          titulo: { type: Sequelize.STRING(120), allowNull: false },
          descripcion: { type: Sequelize.TEXT, allowNull: true },
          categoria: { type: Sequelize.STRING(20), allowNull: false },
          nivel: { type: Sequelize.STRING(20), allowNull: false },
          estado: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'borrador' },
          instructor_id: { type: Sequelize.INTEGER, allowNull: false },
          creado_en: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('now') },
        },
        { transaction },
      );
      await queryInterface.sequelize.query(
        `ALTER TABLE cursos
           ADD CONSTRAINT cursos_instructor_fk FOREIGN KEY (instructor_id)
             REFERENCES usuarios (id) ON DELETE RESTRICT,
           ADD CONSTRAINT cursos_categoria_valida
             CHECK (categoria IN ('programacion', 'diseno', 'idiomas', 'negocios', 'otros')),
           ADD CONSTRAINT cursos_nivel_valido CHECK (nivel IN ('basico', 'intermedio', 'avanzado')),
           ADD CONSTRAINT cursos_estado_valido
             CHECK (estado IN ('borrador', 'publicado', 'archivado'))`,
        { transaction },
      );
      await queryInterface.sequelize.query(
        'CREATE INDEX cursos_instructor_id_idx ON cursos (instructor_id)',
        { transaction },
      );
      await queryInterface.sequelize.query('CREATE INDEX cursos_estado_idx ON cursos (estado)', {
        transaction,
      });
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.dropTable('cursos', { transaction });
    });
  },
};
