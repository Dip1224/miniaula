import { useContext } from 'react';
import { AuthContexto } from '../context/authContexto.js';

export function useAuth() {
  const valor = useContext(AuthContexto);
  if (!valor) {
    throw new Error('useAuth fuera de AuthProvider');
  }
  return valor;
}
