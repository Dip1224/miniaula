module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        'preguntas',
        {
          id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
          enunciado: { type: Sequelize.TEXT, allowNull: false },
          opciones: { type: Sequelize.JSONB, allowNull: false },
          indice_correcto: { type: Sequelize.INTEGER, allowNull: false },
          leccion_id: { type: Sequelize.INTEGER, allowNull: false },
        },
        { transaction },
      );
      await queryInterface.sequelize.query(
        `ALTER TABLE preguntas
           ADD CONSTRAINT preguntas_leccion_fk FOREIGN KEY (leccion_id)
             REFERENCES lecciones (id) ON DELETE CASCADE,
           ADD CONSTRAINT preguntas_opciones_validas CHECK (
             CASE WHEN jsonb_typeof(opciones) = 'array'
               THEN jsonb_array_length(opciones) BETWEEN 2 AND 6
               ELSE false
             END
           ),
           ADD CONSTRAINT preguntas_indice_valido CHECK (
             CASE WHEN jsonb_typeof(opciones) = 'array'
               THEN indice_correcto >= 0 AND indice_correcto < jsonb_array_length(opciones)
               ELSE false
             END
           )`,
        { transaction },
      );
      await queryInterface.sequelize.query(
        'CREATE INDEX preguntas_leccion_id_idx ON preguntas (leccion_id)',
        { transaction },
      );
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.dropTable('preguntas', { transaction });
    });
  },
};
