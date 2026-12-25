import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url))

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': here('./src') } },
  clearScreen: false,
  server: { port: 4120, strictPort: true },
  build: { rollupOptions: { input: [here('./index.html'), here('./cover.html')] } },
})
