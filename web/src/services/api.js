import axios from 'axios';
import { instalarInterceptores } from './interceptores.js';

const urlBase = import.meta.env.VITE_API_URL;

if (!urlBase) {
  throw new Error('Falta VITE_API_URL');
}

export const api = axios.create({ baseURL: urlBase, timeout: 10000 });

instalarInterceptores(api);
