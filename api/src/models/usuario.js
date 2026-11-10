import { DataTypes } from 'sequelize';

export function definirUsuario(sequelize) {
  return sequelize.define(
    'Usuario',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      nombre: { type: DataTypes.STRING(80), allowNull: false },
      email: { type: DataTypes.STRING(254), allowNull: false },
      passwordHash: { type: DataTypes.STRING(255), allowNull: false },
      rol: { type: DataTypes.STRING(20), allowNull: false },
    },
    {
      tableName: 'usuarios',
      timestamps: true,
      createdAt: 'creadoEn',
      updatedAt: false,
      defaultScope: { attributes: { exclude: ['passwordHash'] } },
      scopes: { conPasswordHash: { attributes: { include: ['passwordHash'] } } },
    },
  );
}
