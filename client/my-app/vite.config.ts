import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiUrl = env.VITE_API_URL || 'http://localhost:3000'
  return {
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    // BE CORS chỉ chấp nhận origin 5173 — strictPort để dev server không drift port
    port: 5173,
    strictPort: true,
    // File người dùng tải lên server khi chưa bật S3 (uploads/<năm>/..., uploads/evidence/...) nằm ở backend;
    // ảnh demo trong public/uploads vẫn do Vite phục vụ.
    proxy: {
      '^/uploads/(\\d{4}|evidence|reviews)/': { target: apiUrl, changeOrigin: true },
    },
  },
  }
})
