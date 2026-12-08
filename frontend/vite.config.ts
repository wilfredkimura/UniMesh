import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/campus-a/api': {
        target: 'http://127.0.0.1:8001',
        rewrite: (path) => path.replace(/^\/campus-a/, ''),
      },
      '/campus-b/api': {
        target: 'http://127.0.0.1:8002',
        rewrite: (path) => path.replace(/^\/campus-b/, ''),
      },
      '/campus-c/api': {
        target: 'http://127.0.0.1:8003',
        rewrite: (path) => path.replace(/^\/campus-c/, ''),
      },
    },
  },
})
