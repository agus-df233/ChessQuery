/// <reference types="vitest" />
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Configuración de Vite y Vitest de la app web.
// - En desarrollo, /api se proxea al servicio local según el prefijo, igual que el ALB en la nube:
//   torneos → tournament (8082), partidas → game (8083), el resto → users (8081).
// - Los vendors pesados van en chunks separados para que el caché sobreviva entre releases.
// - Con LAN=1 (make dev-lan) la web se abre a la red local por HTTPS (certificado de mkcert en .certs/) y el IdP
//   simulado se sirve por el mismo origen en /chessquery: así los celulares de la sala entran sin tocar nada más.

const lan = process.env.LAN === '1';
const certs = resolve(__dirname, '../../.certs');

/** HTTPS con el certificado de mkcert: el login (PKCE usa crypto.subtle) y la cámara exigen un contexto seguro. */
const lanHttps = () => {
  const cert = resolve(certs, 'lan.pem');
  const key = resolve(certs, 'lan-key.pem');
  if (!existsSync(cert) || !existsSync(key)) throw new Error('Faltan los certificados de .certs/: usa make dev-lan');
  return { cert: readFileSync(cert), key: readFileSync(key) };
};

// El IdP simulado arma su issuer con el Host y X-Forwarded-Proto: el token sale con iss = https://<IP>:5173/chessquery
const lanProxy = lan
  ? { '/chessquery': { target: 'http://localhost:8090', changeOrigin: false, headers: { 'X-Forwarded-Proto': 'https' } } }
  : {};

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    ...(lan ? { host: true, https: lanHttps() } : {}),
    proxy: {
      ...lanProxy,
      '/api/tournaments': { target: 'http://localhost:8082', changeOrigin: true },
      '/api/public/tournaments': { target: 'http://localhost:8082', changeOrigin: true },
      '/api/games': { target: 'http://localhost:8083', changeOrigin: true },
      '/api/rooms': { target: 'http://localhost:8083', changeOrigin: true }, // salas de juego (servicio game)
      // Partidas en vivo por WebSocket (en la nube lo atiende API Gateway WebSocket)
      '/ws': { target: 'ws://localhost:8083', ws: true, changeOrigin: true },
      '/api/public/games': { target: 'http://localhost:8083', changeOrigin: true },
      '/api': { target: process.env.VITE_DEV_API ?? 'http://localhost:8081', changeOrigin: true },
    },
  },
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          // Las librerías de QR se cargan con import() (acreditación y códigos QR): que queden en sus propios chunks diferidos
          // chess.js (pizarra, visor, planillas) también: solo en las vistas que lo usan
          if (/@zxing|\/qrcode\/|dijkstrajs|ts-custom-error|\/chess\.js\//.test(id)) return undefined;
          if (id.includes('oidc-client-ts') || id.includes('react-oidc-context')) return 'vendor-auth';
          if (id.includes('@tanstack')) return 'vendor-query';
          if (id.includes('react-router')) return 'vendor-router';
          if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/scheduler/')) return 'vendor-react';
          return 'vendor';
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/setupTests.ts',
    // Vitest solo corre las pruebas de src/; las de e2e/ son de Playwright (make e2e)
    include: ['src/**/*.spec.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      exclude: ['node_modules/', 'dist/', 'src/main.tsx', 'src/vite-env.d.ts', '**/*.spec.*'],
    },
  },
});
