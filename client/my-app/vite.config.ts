import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // BE CORS chỉ chấp nhận origin 5173 — strictPort để dev server không drift port
    port: 5173,
    strictPort: true,
  },
})
