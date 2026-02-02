import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5174,
    proxy: {
      '/api': {
        target: 'http://localhost:5051',
        changeOrigin: true,
        timeout: 600000, // 10 minutes for large uploads
        proxyTimeout: 600000,
        configure: (proxy) => {
          // Increase max body size for file uploads
          proxy.on('proxyReq', (proxyReq, req) => {
            // Remove content-length limit by not buffering
            if (req.headers['content-type']?.includes('multipart/form-data')) {
              proxyReq.setHeader('connection', 'keep-alive');
            }
          });
        },
      },
    },
  },
})
