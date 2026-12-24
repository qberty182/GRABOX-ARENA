import { defineConfig } from 'vite';

export default defineConfig({
  // GitHub Pages project site: https://qberty182.github.io/GRABOX-ARENA/.
  // Keep the trailing slash so Vite emits URLs inside the repository sub-path.
  base: '/GRABOX-ARENA/',
  server: {
    host: '127.0.0.1',
    // 5173 is the Vite default and is often already taken; 5180 keeps
    // `npm run dev` predictable on a developer machine running other apps.
    port: 5180,
    strictPort: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
  },
  build: {
    target: 'es2022',
    sourcemap: true,
    // Three.js + GLTFLoader, the armed viewmodel rigs, combat FX and the
    // expanded harbor world land around ~1.0 MB minified. The overcast pass
    // (procedural lamps, props, water, backdrop, trees, wet-material shaders
    // and extra canvas textures) adds roughly another 110–130 kB. One cached
    // game chunk is still fine for this prototype; 1400 keeps headroom so the
    // advisory limit only flags unexpected growth beyond the current budget.
    chunkSizeWarningLimit: 1400,
  },
});
