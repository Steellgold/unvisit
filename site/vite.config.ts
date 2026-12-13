import { readFile } from 'node:fs/promises';
import { defineConfig, transformWithOxc, type Plugin } from 'vite';

// `file.ts?js` gives the compiled file as a string: the popup demo inlines the extension sources.
const compiled: Plugin = {
  name: 'compiled-source',
  enforce: 'pre',
  async load(id) {
    if (!id.endsWith('.ts?js')) return;
    const file = id.slice(0, -'?js'.length);
    this.addWatchFile(file);
    const { code } = await transformWithOxc(await readFile(file, 'utf8'), file);
    return `export default ${JSON.stringify(code)};`;
  },
};

export default defineConfig({
  plugins: [compiled],
  // The demo reads the extension sources, one folder up.
  server: { fs: { allow: ['..'] } },
  build: { rollupOptions: { input: ['index.html', 'privacy.html'] } },
});
