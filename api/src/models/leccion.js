import { DataTypes } from 'sequelize';

export function definirLeccion(sequelize) {
  return sequelize.define(
    'Leccion',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      titulo: { type: DataTypes.STRING(120), allowNull: false },
      tipo: { type: DataTypes.STRING(20), allowNull: false },
      contenido: { type: DataTypes.TEXT, allowNull: true },
      videoUrl: { type: DataTypes.STRING(2048), allowNull: true },
      orden: { type: DataTypes.INTEGER, allowNull: false },
      notaMinima: { type: DataTypes.INTEGER, allowNull: true },
      cursoId: { type: DataTypes.INTEGER, allowNull: false },
    },
    { tableName: 'lecciones', timestamps: false },
  );
}
