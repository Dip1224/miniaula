module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        'lecciones',
        {
          id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
          titulo: { type: Sequelize.STRING(120), allowNull: false },
          tipo: { type: Sequelize.STRING(20), allowNull: false },
          contenido: { type: Sequelize.TEXT, allowNull: true },
          video_url: { type: Sequelize.STRING(2048), allowNull: true },
          orden: { type: Sequelize.INTEGER, allowNull: false },
          nota_minima: { type: Sequelize.INTEGER, allowNull: true },
          curso_id: { type: Sequelize.INTEGER, allowNull: false },
        },
        { transaction },
      );
      await queryInterface.sequelize.query(
        `ALTER TABLE lecciones
           ADD CONSTRAINT lecciones_curso_fk FOREIGN KEY (curso_id)
             REFERENCES cursos (id) ON DELETE CASCADE,
           ADD CONSTRAINT lecciones_curso_orden_unico UNIQUE (curso_id, orden)
             DEFERRABLE INITIALLY IMMEDIATE,
           ADD CONSTRAINT lecciones_tipo_valido CHECK (tipo IN ('contenido', 'cuestionario')),
           ADD CONSTRAINT lecciones_orden_positivo CHECK (orden >= 1),
           ADD CONSTRAINT lecciones_nota_minima_rango CHECK (nota_minima BETWEEN 0 AND 100),
           ADD CONSTRAINT lecciones_nota_solo_cuestionario
             CHECK (tipo = 'cuestionario' OR nota_minima IS NULL)`,
        { transaction },
      );
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.dropTable('lecciones', { transaction });
    });
  },
};
