import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearConexion } from '../src/db/sequelize.js';
import { serializarUsuario } from '../src/utils/serializadores.js';

const { sequelize, modelos } = crearConexion(process.env.DATABASE_URL);
const { Usuario } = modelos;

beforeAll(async () => {
  await sequelize.authenticate();
});

afterAll(async () => {
  await sequelize.close();
});

describe('serializarUsuario', () => {
  it('nunca devuelve el hash, aunque la instancia lo traiga', async () => {
    const creado = await Usuario.create({
      nombre: 'Ana',
      email: 'ana@miniaula.test',
      passwordHash: 'hash-que-no-debe-salir',
      rol: 'instructor',
    });
    const conHash = await Usuario.scope('conPasswordHash').findByPk(creado.id);

    const serializado = serializarUsuario(conHash);

    expect(Object.keys(serializado).sort()).toEqual(['creadoEn', 'email', 'id', 'nombre', 'rol']);
    expect(serializado).toEqual({
      id: creado.id,
      nombre: 'Ana',
      email: 'ana@miniaula.test',
      rol: 'instructor',
      creadoEn: creado.creadoEn.toISOString(),
    });
    const texto = JSON.stringify(serializado);
    expect(texto).not.toContain('passwordHash');
    expect(texto).not.toContain('password_hash');
    expect(texto).not.toContain('hash-que-no-debe-salir');
  });

  it('acepta un objeto plano y descarta los campos que no están en la lista', () => {
    const serializado = serializarUsuario({
      id: 3,
      nombre: 'Luis',
      email: 'luis@miniaula.test',
      rol: 'estudiante',
      creadoEn: new Date('2026-11-10T14:00:00.000Z'),
      passwordHash: 'otro-hash',
      extra: 'no',
    });

    expect(serializado).toEqual({
      id: 3,
      nombre: 'Luis',
      email: 'luis@miniaula.test',
      rol: 'estudiante',
      creadoEn: '2026-11-10T14:00:00.000Z',
    });
  });
});
