import { fileURLToPath, URL } from 'node:url'
import { cpSync, createReadStream, statSync } from 'node:fs'
import { extname, resolve, sep } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'

const cesiumBuild = fileURLToPath(
  new URL('./node_modules/cesium/Build/Cesium/', import.meta.url),
)
const cesiumAssets = ['Assets', 'ThirdParty', 'Widgets', 'Workers']
const spatialAssetsRoot = fileURLToPath(new URL('./static-assets', import.meta.url))
const SPATIAL_MOUNT_PREFIX = '/spatial-assets/'

const SPATIAL_MIME_TYPES: Record<string, string> = {
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.wasm': 'application/wasm',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.geojson': 'application/geo+json; charset=utf-8',
  '.bin': 'application/octet-stream',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.md': 'text/markdown; charset=utf-8',
}

function createSpatialAssetsMiddleware() {
  const rootPrefix = spatialAssetsRoot.endsWith(sep) ? spatialAssetsRoot : `${spatialAssetsRoot}${sep}`
  return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const rawUrl = req.url ?? ''
    if (!rawUrl.startsWith(SPATIAL_MOUNT_PREFIX)) {
      next()
      return
    }
    if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') {
      res.statusCode = 405
      res.end()
      return
    }
    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Origin', '*')
      res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS')
      res.statusCode = 204
      res.end()
      return
    }

    const qIdx = rawUrl.indexOf('?')
    const pathname = qIdx >= 0 ? rawUrl.slice(0, qIdx) : rawUrl
    const hasVersionQuery = qIdx >= 0 && /[?&]v=/.test(rawUrl.slice(qIdx))
    let relPath: string
    try {
      relPath = decodeURIComponent(pathname.slice(SPATIAL_MOUNT_PREFIX.length))
    } catch {
      res.statusCode = 400
      res.end('Bad Request')
      return
    }

    const absPath = resolve(spatialAssetsRoot, relPath)
    if (absPath !== spatialAssetsRoot && !absPath.startsWith(rootPrefix)) {
      res.statusCode = 403
      res.end('Forbidden')
      return
    }

    let stats
    try {
      stats = statSync(absPath)
    } catch {
      res.statusCode = 404
      res.end('Not Found')
      return
    }
    if (!stats.isFile()) {
      res.statusCode = 404
      res.end('Not Found')
      return
    }

    const ext = extname(absPath).toLowerCase()
    res.setHeader('Content-Type', SPATIAL_MIME_TYPES[ext] ?? 'application/octet-stream')
    res.setHeader('Content-Length', String(stats.size))
    res.setHeader('Accept-Ranges', 'bytes')
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader(
      'Cache-Control',
      hasVersionQuery ? 'public, max-age=31536000, immutable' : 'no-cache',
    )
    if (req.method === 'HEAD') {
      res.statusCode = 200
      res.end()
      return
    }
    createReadStream(absPath).pipe(res)
  }
}

function reservoirSpatialAssetsPlugin(): Plugin {
  const middleware = createSpatialAssetsMiddleware()
  return {
    name: 'reservoir-spatial-assets',
    configureServer(server) {
      server.middlewares.use(middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware)
    },
  }
}

export default defineConfig(({ mode, command }) => {
  const target =
    mode === 'studio' ? 'studio' : mode === 'app' ? 'app' : 'combined'

  return {
    plugins: [
      vue(),
      reservoirSpatialAssetsPlugin(),
      {
        name: 'reservoir-cesium-static',
        apply: 'build',
        writeBundle({ dir }) {
          if (!dir) return
          for (const asset of cesiumAssets) {
            cpSync(
              resolve(cesiumBuild, asset),
              resolve(dir, 'cesium-static', asset),
              { recursive: true },
            )
          }
          cpSync(
            resolve(cesiumBuild, '../../LICENSE.md'),
            resolve(dir, 'cesium-static/LICENSE.md'),
          )
        },
      },
    ],
    define: {
      __APP_RUNTIME_TARGET__: JSON.stringify(target),
      CESIUM_BASE_URL: JSON.stringify(
        command === 'build'
          ? '/cesium-static/'
          : '/node_modules/cesium/Build/Cesium/',
      ),
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        '@twin-ui': fileURLToPath(new URL('./src/twin-ui', import.meta.url)),
      },
    },
    server: {
      host: '127.0.0.1',
      port: target === 'studio' ? 5181 : 5180,
      strictPort: false,
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:8090',
          changeOrigin: true,
        },
        '/health': {
          target: 'http://127.0.0.1:8090',
          changeOrigin: true,
        },
      },
    },
    preview: {
      host: '127.0.0.1',
      port: 4173,
      strictPort: false,
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:8090',
          changeOrigin: true,
        },
        '/health': {
          target: 'http://127.0.0.1:8090',
          changeOrigin: true,
        },
      },
    },
    build: {
      target: 'es2022',
      sourcemap: false,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (
              id.includes('node_modules/vue/') ||
              id.includes('node_modules/vue-router/') ||
              id.includes('node_modules/pinia/')
            ) {
              return 'vue-vendor'
            }
            if (id.includes('node_modules/element-plus/')) {
              return 'element-plus'
            }
            if (
              id.includes('node_modules/echarts/') ||
              id.includes('node_modules/vue-echarts/')
            ) {
              return 'echarts'
            }
            return undefined
          },
        },
      },
    },
  }
})
