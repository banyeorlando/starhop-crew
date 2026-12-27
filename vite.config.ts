import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  build: {
    assetsDir: 'app',
    // Phaser's full runtime ships as a single ESM module.
    chunkSizeWarningLimit: 1800,
    rolldownOptions: {
      input: { index: 'index.html', workshop: 'workshop.html' },
      output: { codeSplitting: { groups: [{ name: 'phaser', test: /node_modules\/phaser/ }] } },
    },
  },
})
