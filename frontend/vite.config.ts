import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The dev server proxies /api to the FastAPI backend (spec section 3).
// 127.0.0.1 is used instead of "localhost" because Node may resolve localhost to IPv6 (::1)
// on Windows while Uvicorn listens on IPv4.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
})
