import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig(({ mode }) => {
  const target = mode === 'studio' ? 'studio' : mode === 'app' ? 'app' : 'combined'

  return {
    plugins: [vue()],
    define: {
      __APP_RUNTIME_TARGET__: JSON.stringify(target),
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        '@twin-ui': fileURLToPath(new URL('./src/twin-ui', import.meta.url)),
      },
    },
    server: {
      host: '127.0.0.1',
      port: target === 'studio' ? 5174 : 5173,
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
            if (id.includes('node_modules/echarts/') || id.includes('node_modules/vue-echarts/')) {
              return 'echarts'
            }
            return undefined
          },
        },
      },
    },
  }
})
