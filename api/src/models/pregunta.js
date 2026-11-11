import { DataTypes } from 'sequelize';

export function definirPregunta(sequelize) {
  return sequelize.define(
    'Pregunta',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      enunciado: { type: DataTypes.TEXT, allowNull: false },
      opciones: { type: DataTypes.JSONB, allowNull: false },
      indiceCorrecto: { type: DataTypes.INTEGER, allowNull: false },
      leccionId: { type: DataTypes.INTEGER, allowNull: false },
    },
    {
      tableName: 'preguntas',
      timestamps: false,
      defaultScope: { attributes: { exclude: ['indiceCorrecto'] } },
      scopes: { conRespuesta: { attributes: { include: ['indiceCorrecto'] } } },
    },
  );
}
