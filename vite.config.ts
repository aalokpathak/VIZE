import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { vercelApi } from './dev/vercelApi';

const page = (file: string) => fileURLToPath(new URL(file, import.meta.url));

export default defineConfig({
  plugins: [react(), vercelApi()],
  build: {
    target: 'es2022',
    // Two pages: the text-to-image editor and the collage maker
    rollupOptions: { input: { main: page('./index.html'), collage: page('./collage.html') } },
  },
  ssr: {
    // Native module — load it from node_modules as-is in the dev API server
    external: ['@napi-rs/canvas'],
  },
});
