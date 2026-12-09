import { fileURLToPath, URL } from 'node:url'
import { cpSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

const cesiumBuild = fileURLToPath(
  new URL('./node_modules/cesium/Build/Cesium/', import.meta.url),
)
const cesiumAssets = ['Assets', 'ThirdParty', 'Widgets', 'Workers']

export default defineConfig(({ mode, command }) => {
  const target =
    mode === 'studio' ? 'studio' : mode === 'app' ? 'app' : 'combined'

  return {
    plugins: [
      vue(),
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
    },
    preview: {
      host: '127.0.0.1',
      port: 4173,
      strictPort: false,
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
