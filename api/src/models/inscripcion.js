import { DataTypes } from 'sequelize';

export function definirInscripcion(sequelize) {
  return sequelize.define(
    'Inscripcion',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      estudianteId: { type: DataTypes.INTEGER, allowNull: false },
      cursoId: { type: DataTypes.INTEGER, allowNull: false },
      completado: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    },
    {
      tableName: 'inscripciones',
      timestamps: true,
      createdAt: 'fechaInscripcion',
      updatedAt: false,
    },
  );
}
