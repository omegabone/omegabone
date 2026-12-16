import { defineConfig } from 'vite'
import fs from 'fs'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { ViteImageOptimizer } from 'vite-plugin-image-optimizer'

const megaverseShapesPlugin = {
  name: 'megaverse-shapes-saver',
  configureServer(server: { middlewares: { use: (...args: any[]) => void } }) {
    // Match vercel.json rewrite so /BirdSong and /birdsong load birdsong.html locally too
    server.middlewares.use((req: any, _res: any, next: () => void) => {
      if (req.url === '/BirdSong' || req.url === '/birdsong') {
        req.url = '/birdsong.html'
      }
      next()
    })
    const dataPath = path.resolve(__dirname, 'src/app/data/megaverseLandmarks.json')
    server.middlewares.use('/__megaverse-shapes', (req, res, next) => {
      if (req.method !== 'POST') return next()
      let body = ''
      req.on('data', (chunk: Buffer) => {
        body += chunk.toString()
      })
      req.on('end', () => {
        try {
          const parsed = JSON.parse(body)
          if (!parsed || !Array.isArray(parsed.landmarks)) {
            res.statusCode = 400
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ ok: false, error: 'Invalid payload' }))
            return
          }
          fs.writeFileSync(dataPath, JSON.stringify(parsed, null, 2) + '\n', 'utf8')
          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ ok: true }))
        } catch (err) {
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ ok: false, error: String(err) }))
        }
      })
    })
  },
}

const figmaAssetPlugin = {
  name: 'figma-asset-resolver',
  resolveId(id: string) {
    if (id.startsWith('figma:asset/')) {
      const filename = id.replace('figma:asset/', '')
      return path.resolve(__dirname, 'src/assets', filename)
    }
  },
}

export default defineConfig({
  // Visible in the /practice footer so anyone can tell which build they're on
  define: {
    __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)),
  },
  plugins: [
    // The React and Tailwind plugins are both required for Make, even if
    // Tailwind is not being actively used – do not remove them
    react(),
    tailwindcss(),
    figmaAssetPlugin,
    megaverseShapesPlugin,
    ViteImageOptimizer({
      png: { quality: 80 },
      jpeg: { quality: 80 },
      jpg: { quality: 80 },
      webp: { lossless: false, quality: 80 },
    }),
  ],
  resolve: {
    alias: {
      // Alias @ to the src directory
      '@': path.resolve(__dirname, './src'),
    },
  },

  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router'],
          ui: ['lucide-react', 'motion'],
          radix: [
            '@radix-ui/react-dialog',
            '@radix-ui/react-dropdown-menu',
            '@radix-ui/react-select',
            '@radix-ui/react-tabs',
            '@radix-ui/react-tooltip',
          ],
        },
      },
    },
  },

  // File types to support raw imports. Never add .css, .tsx, or .ts files to this.
  assetsInclude: ['**/*.svg', '**/*.csv'],
})
