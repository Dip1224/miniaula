module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.query(
      `ALTER TABLE lecciones
         ADD CONSTRAINT lecciones_cuestionario_con_nota
           CHECK (tipo <> 'cuestionario' OR nota_minima IS NOT NULL)`,
    );
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(
      'ALTER TABLE lecciones DROP CONSTRAINT lecciones_cuestionario_con_nota',
    );
  },
};
