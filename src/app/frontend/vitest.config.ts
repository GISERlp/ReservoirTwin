import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
    dedupe: ['vue', 'echarts', 'element-plus', '@lucide/vue'],
  },
  test: {
    environment: 'happy-dom',
    globals: false,
    include: ['tests/unit/**/*.spec.ts'],
  },
})
