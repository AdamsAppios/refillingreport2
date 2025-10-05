// vite.config.js
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,       // or '0.0.0.0' – binds to your LAN IP
    port: 5173,
    strictPort: true, // fail if the port is taken (clearer errors)
  },
  preview: {
    host: true,
    port: 4173,
  },
})
