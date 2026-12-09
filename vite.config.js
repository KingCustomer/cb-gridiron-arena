import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'

// https://vite.dev/config/
// Two pages: the Infinite Gridiron homepage at / and the Arena game at /arena/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        home: resolve(import.meta.dirname, 'index.html'),
        arena: resolve(import.meta.dirname, 'arena/index.html'),
      },
    },
  },
})
