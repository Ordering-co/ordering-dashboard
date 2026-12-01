import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import react from '@vitejs/plugin-react'
import { storeOnboardingTranslationsPlugin } from '../storeOnboardingTranslations.mjs'
import { defineConfig } from 'vite'

const root = fileURLToPath(new URL('../../', import.meta.url))

// redesign its own batch boundary on its own port (5182), so the shared 3018 fixtures
// and the other isolated batches (3083, 3099, …) stay untouched. Copied from
// app-b8-brands-markups.vite.config.mjs (same deps, same aliases); only the port and the cache dir differ.
export default defineConfig({
  root,
  cacheDir: 'node_modules/.vite-brand-system-app-5182',
  base: '/',
  configFile: false,
  envFile: false,
  publicDir: 'public',
  plugins: [
    storeOnboardingTranslationsPlugin(),
    {
      name: 'strip-node-protocol',
      enforce: 'pre',
      resolveId (source) {
        if (source?.startsWith('node:')) return source.slice(5)
      }
    },
    react({
      include: /\.[jt]sx?$/,
      babel: {
        babelrc: false,
        configFile: false,
        presets: [['@babel/preset-react', { runtime: 'automatic' }]],
        plugins: [['babel-plugin-styled-components', { displayName: true, fileName: false }]]
      }
    })
  ],
  resolve: {
    alias: {
      '~': resolve(root, 'src'),
      '~components': resolve(root, 'src/@/components-dashboard/src'),
      '~ui': resolve(root, 'src/@/components-dashboard/src/ui')
    }
  },
  optimizeDeps: {
    entries: ['index.html'],
    force: true,
    include: [
      '@base-ui/react/alert-dialog',
      '@base-ui/react/button',
      '@base-ui/react/collapsible',
      '@base-ui/react/input',
      '@base-ui/react/select',
      '@base-ui/react/tooltip'
    ],
    esbuildOptions: { loader: { '.js': 'jsx' } }
  },
  server: {
    host: '127.0.0.1',
    port: 5182,
    strictPort: true,
    open: false
  }
})
