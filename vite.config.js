import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'

// https://vite.dev/config/
// Three pages: the Infinite Gridiron homepage at /, the Arena game at /arena/,
// the Mayhem '97 version (explosions + drive modifiers) at /gameday/,
// and Mayhem '97 on the 3D polygon field at /gameday3d/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        home: resolve(import.meta.dirname, 'index.html'),
        arena: resolve(import.meta.dirname, 'arena/index.html'),
        gameday: resolve(import.meta.dirname, 'gameday/index.html'),
        gameday3d: resolve(import.meta.dirname, 'gameday3d/index.html'),
      },
    },
  },
})
