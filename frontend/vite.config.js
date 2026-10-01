import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  const devApiOrigin =
    env.VITE_DEV_API_ORIGIN?.replace(/\/$/, '') || 'http://localhost:3000'

  return {
    plugins: [react(), tailwindcss()],
    server: {
      proxy: {
        '/api': {
          target: devApiOrigin,
          changeOrigin: true,
          timeout: 360_000,
          proxyTimeout: 360_000,
        },
      },
    },
  }
})
