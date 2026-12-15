import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ command }) => ({
  // GitHub Pages では /<リポジトリ名>/ 配下で配信される
  base: command === 'build' ? (process.env.VITE_BASE ?? '/') : '/',
  plugins: [react(), tailwindcss()],
  server: { port: 5190 },
  build: { chunkSizeWarningLimit: 1000 },
  test: { environment: 'node', include: ['tests/**/*.test.ts', 'private/**/*.test.ts'] },
}))
