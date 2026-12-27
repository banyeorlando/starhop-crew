import { defineConfig } from 'vite'
import { publishSite, siteAssets } from './tools/site.ts'

export default defineConfig(({ command }) => {
  const site = command === 'build' ? siteAssets() : undefined
  return {
    base: './',
    define: { __STARHOP_IMAGES__: JSON.stringify(site?.images ?? {}) },
    plugins: site
      ? [
          {
            name: 'starhop-offline',
            writeBundle() {
              publishSite(site.files)
            },
          },
        ]
      : [],
    build: {
      copyPublicDir: false,
      assetsDir: 'app',
      // Phaser's full runtime ships as a single ESM module.
      chunkSizeWarningLimit: 1800,
      rolldownOptions: {
        input: { index: 'index.html', workshop: 'workshop.html' },
        output: { codeSplitting: { groups: [{ name: 'phaser', test: /node_modules\/phaser/ }] } },
      },
    },
  }
})
