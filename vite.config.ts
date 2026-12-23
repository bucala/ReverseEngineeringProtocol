import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      { find: '@', replacement: resolve(import.meta.dirname, 'src') },
      // The default files are CommonJS, whose default export is not resolved by the bundler.
      { find: /^@mui\/icons-material\/(?!esm\/)(.+)$/, replacement: '@mui/icons-material/esm/$1' },
    ],
  },
  server: {
    port: 3000,
    strictPort: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: process.env.VITE_SOURCEMAP === 'true',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (/node_modules\/(@mui|@emotion)\//.test(id)) return 'mui'
          if (id.includes('node_modules/three/')) return 'three'
          if (/node_modules\/(i18next|react-i18next)/.test(id)) return 'i18n'
        },
      },
    },
  },
  envPrefix: ['VITE_', 'TAURI_'],
})
