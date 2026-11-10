import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const { VITE_API_URL } = loadEnv(mode, process.cwd(), 'VITE_');

  if (!VITE_API_URL) {
    throw new Error(
      'Falta VITE_API_URL: copia web/.env.example a web/.env o pásala al compilar (en Docker va como ARG).',
    );
  }

  return {
    plugins: [react(), tailwindcss()],
  };
});
