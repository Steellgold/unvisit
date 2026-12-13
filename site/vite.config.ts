import { defineConfig } from 'vite';

export default defineConfig({
  // The demo reads the extension sources, one folder up.
  server: { fs: { allow: ['..'] } },
  build: { rollupOptions: { input: ['index.html', 'privacy.html'] } },
});
