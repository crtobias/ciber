import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url))

export default defineConfig({
  root: here('.'),
  plugins: [react()],
  resolve: { alias: { '@server': here('../servidor/domain'), '@': here('./src') } },
  server: { port: 4110, strictPort: true, proxy: { '/api': 'http://127.0.0.1:4100' } },
  build: { outDir: 'dist', emptyOutDir: true },
})
