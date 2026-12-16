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
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/@fortawesome/')) return 'icons'
          if (id.includes('/node_modules/react-dom/')) return 'react-dom'
        },
      },
    },
  },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
})
