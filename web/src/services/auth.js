import { api } from './api.js';

export async function login(datos) {
  const respuesta = await api.post('/auth/login', datos);
  return respuesta.data;
}

export async function registrar(datos) {
  const respuesta = await api.post('/auth/register', datos);
  return respuesta.data;
}

export async function actualizarPerfil(datos) {
  const respuesta = await api.put('/users/me', datos);
  return respuesta.data;
}
