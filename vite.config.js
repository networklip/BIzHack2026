import { defineConfig, splitVendorChunkPlugin } from 'vite'
import react from '@vitejs/plugin-react'

const THREE_VENDOR_PACKAGES = ['three', '@react-three/fiber', '@react-three/drei', '@react-three/postprocessing', 'postprocessing']

export default defineConfig({
  plugins: [react(), splitVendorChunkPlugin()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    proxy: {
      '/api': {
        target: process.env.VITE_API_URL || 'http://localhost:8000',
        rewrite: path => path.replace(/^\/api/, ''),
        changeOrigin: true,
      }
    }
  },
  build: {
    chunkSizeWarningLimit: 700,
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (THREE_VENDOR_PACKAGES.some(pkg => id.includes(`node_modules/${pkg}/`))) {
            return 'three-vendor'
          }
        },
      },
    },
  },
  optimizeDeps: {
    include: ['three', '@react-three/fiber', '@react-three/drei'],
  },
})
