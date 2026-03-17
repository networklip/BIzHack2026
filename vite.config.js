import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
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
    rollupOptions: {
      output: {
        manualChunks: {
          // Vendor chunks — keep each < 500KB
          'vendor-react':  ['react', 'react-dom'],
          'vendor-three':  ['three', '@react-three/fiber', '@react-three/drei', '@react-three/postprocessing'],
          'vendor-charts': ['chart.js', 'react-chartjs-2', 'recharts'],
          'vendor-framer': ['framer-motion'],
          'vendor-query':  ['@tanstack/react-query', 'zustand', 'axios'],
        },
      },
    },
    chunkSizeWarningLimit: 500,
    sourcemap: false,
  },
  optimizeDeps: {
    include: ['three', '@react-three/fiber', '@react-three/drei'],
  },
})
