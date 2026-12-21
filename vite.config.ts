import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const ngrokAllowedHosts = [
  '.ngrok-free.app',
  '.ngrok.app',
  '.ngrok.dev',
  '.ngrok.io',
]

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    allowedHosts: ngrokAllowedHosts,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3000',
        changeOrigin: true,
      },
      '/health': {
        target: 'http://127.0.0.1:3000',
        changeOrigin: true,
      },
    },
  },
})
