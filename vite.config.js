import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    // Top-level await is used for the asset preload gate; the game needs a
    // modern browser anyway (WebGL2, AnimationMixer).
    target: 'es2022',
    chunkSizeWarningLimit: 900
  }
});
