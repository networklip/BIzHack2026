import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

const require = createRequire(import.meta.url)
const THREE_VENDOR_PACKAGES = ['three', '@react-three/fiber', '@react-three/drei', '@react-three/postprocessing', 'postprocessing']
// Loaded by every route, and changes far less often than app code, so it caches separately.
const APP_VENDOR = /node_modules\/(react|react-dom|scheduler|react-router|react-router-dom|zustand|use-sync-external-store|lucide-react)\//
const EMPTY_MODULE = fileURLToPath(new URL('./src/stubs/empty-module.js', import.meta.url))

/**
 * Serves the Vercel function in api/claude.js from the dev server, so the AI path runs
 * locally exactly as deployed. Without CLAUDE_API_KEY it answers "not configured" and the
 * app quietly uses its on-device assistant. Nothing is proxied to a backend that isn't there.
 */
function devApi(env) {
  return {
    name: 'gridpulse-dev-api',
    configureServer(server) {
      if (env.CLAUDE_API_KEY && !process.env.CLAUDE_API_KEY) process.env.CLAUDE_API_KEY = env.CLAUDE_API_KEY
      server.middlewares.use('/api/claude', async (req, res) => {
        const path = require.resolve('./api/claude.js')
        delete require.cache[path] // pick up edits without restarting
        const handler = require(path)
        let raw = ''
        for await (const chunk of req) raw += chunk
        try { req.body = raw ? JSON.parse(raw) : {} } catch { req.body = null }
        res.status = (code) => { res.statusCode = code; return res }
        res.json = (obj) => { if (!res.headersSent) res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(obj)); return res }
        await handler(req, res)
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // Only proxy /api when a real backend is configured; otherwise the dev middleware answers.
  const proxy = env.VITE_API_URL ? { '/api': { target: env.VITE_API_URL, changeOrigin: true } } : undefined

  return {
    plugins: [react(), ...(env.VITE_API_URL ? [] : [devApi(env)])],
    resolve: {
      alias: { html2canvas: EMPTY_MODULE, dompurify: EMPTY_MODULE, canvg: EMPTY_MODULE },
    },
    // Local only: the dev server can hold CLAUDE_API_KEY. Use `npm run dev -- --host` to share it.
    server: { port: 3000, proxy },
    preview: { port: 4173 },
    build: {
      chunkSizeWarningLimit: 1100,
      sourcemap: false,
      rollupOptions: {
        output: {
          manualChunks(id) {
            // Rollup otherwise co-locates Vite's preload helper with three.js (which uses it too),
            // making every route download three-vendor. Keep it in its own tiny chunk.
            if (id.includes('vite/preload-helper') || id.includes('commonjsHelpers')) return 'runtime'
            if (THREE_VENDOR_PACKAGES.some(pkg => id.includes(`node_modules/${pkg}/`))) return 'three-vendor'
            if (APP_VENDOR.test(id)) return 'vendor'
          },
        },
      },
    },
    optimizeDeps: { include: ['three', '@react-three/fiber', '@react-three/drei'] },
    test: {
      environment: 'node',
      include: ['tests/unit/**/*.test.js'],
    },
  }
})
