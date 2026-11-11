import { Sequelize } from 'sequelize';
import { definirModelos } from '../models/index.js';

export function crearConexion(url) {
  const sequelize = new Sequelize(url, {
    dialect: 'postgres',
    logging: false,
    define: { underscored: true },
  });
  return { sequelize, modelos: definirModelos(sequelize) };
}
