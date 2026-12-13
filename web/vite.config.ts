import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: '/',
  resolve: {
    tsconfigPaths: true,
  },
  server: {
    // Local backend: uv run uvicorn app.main:app (see README › Ejecutar en local).
    proxy: { '/api': 'http://127.0.0.1:8000' },
  },
  plugins: [
    tailwindcss(),
    tanstackStart({
      // Static SPA output so S3 + CloudFront serves /index.html without an SSR server.
      spa: {
        enabled: true,
        prerender: {
          outputPath: '/index.html',
        },
      },
    }),
    viteReact(),
  ],
})
