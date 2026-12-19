import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = (env.VITE_API_PROXY_TARGET || 'https://backend-edupro.onrender.com').replace(/\/+$/, '');
  return {
    plugins: [react()],
    server: {
      port: 5173,
      // En desarrollo las peticiones a /api se reenvían al backend (evita problemas de CORS).
      proxy: { '/api': { target, changeOrigin: true, secure: true } },
    },
  };
});
