import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

// Address selectors use names within their parent area. Omit unused codes from the bundle.
const locationNames = {
  name: 'rwanda-location-names',
  enforce: 'pre',
  transform(source, id) {
    if (!id.endsWith('/rwanda-locations.json')) return
    const data = JSON.parse(source, (key, value) => (key === 'code' ? undefined : value))
    return { code: JSON.stringify(data), map: null }
  },
}

export default defineConfig({
  plugins: [react(), tailwind(), locationNames],
  server: {
    proxy: {
      '/api': {
        target: process.env.API_PROXY_TARGET || 'http://127.0.0.1:5000',
        proxyTimeout: 35000,
        configure(proxy) {
          // Return a retryable response even when the watched server restarts mid-request.
          proxy.prependListener('error', (error, _req, res) => {
            if (!['ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT'].includes(error.code)) return
            if (res.headersSent || res.writableEnded || !res.writeHead) return
            res.writeHead(503, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ message: 'The API is restarting. Please retry.' }))
          })
        },
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/@fortawesome/fontawesome-svg-core/')) return 'icons'
          if (id.includes('/node_modules/react-dom/')) return 'react-dom'
        },
      },
    },
  },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
})
