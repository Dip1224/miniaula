import { DataTypes } from 'sequelize';

export function definirCurso(sequelize) {
  return sequelize.define(
    'Curso',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      titulo: { type: DataTypes.STRING(120), allowNull: false },
      descripcion: { type: DataTypes.TEXT, allowNull: true },
      categoria: { type: DataTypes.STRING(20), allowNull: false },
      nivel: { type: DataTypes.STRING(20), allowNull: false },
      estado: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'borrador' },
      instructorId: { type: DataTypes.INTEGER, allowNull: false },
    },
    { tableName: 'cursos', timestamps: true, createdAt: 'creadoEn', updatedAt: false },
  );
}
