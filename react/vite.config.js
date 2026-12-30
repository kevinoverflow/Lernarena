import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Backend (server.py) for /api, /slides and slide images. Override with LERN_BACKEND.
const BACKEND = process.env.LERN_BACKEND || 'http://127.0.0.1:8770';
const proxy = {
  '/api': { target: BACKEND, changeOrigin: true },
  '/slides': { target: BACKEND, changeOrigin: true },
};

export default defineConfig({
  plugins: [react()],
  base: process.env.LERN_BASE || '/',
  server: { host: '0.0.0.0', port: 8872, proxy },
  preview: { host: '0.0.0.0', port: 8772, proxy, allowedHosts: true },
  build: {
    outDir: process.env.LERN_OUT || 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 3000,
  },
});
