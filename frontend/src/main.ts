import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { INDUSTRIAL_HUD_TOKENS, applyTwinThemeToDom, initTwinThemeFromStorage } from '@twin-ui'
import App from './App.vue'
import router from './app/router'
import './styles/main.css'

function sanitizeStaleBusinessStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return
    const rawV1 = window.localStorage.getItem('twin-ui-style-config-v1')
    if (rawV1) {
      const parsed = JSON.parse(rawV1) as { theme?: unknown }
      if (parsed?.theme === 'light-glass') {
        window.localStorage.removeItem('twin-ui-style-config-v1')
      }
    }
    const rawV2 = window.localStorage.getItem('twin-ui-style-config-v2')
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as { family?: unknown; theme?: unknown }
      if (
        parsed?.family === 'scientific-pro' ||
        parsed?.theme === 'light-glass' ||
        parsed?.theme === 'scientific-pro-blue'
      ) {
        window.localStorage.removeItem('twin-ui-style-config-v2')
      }
    }
  } catch {
    // ignore storage errors
  }
}

const isStudioProcess = import.meta.env.DEV && __APP_RUNTIME_TARGET__ === 'studio'
const isCombinedStudioRoute =
  import.meta.env.DEV &&
  __APP_RUNTIME_TARGET__ === 'combined' &&
  typeof window !== 'undefined' &&
  window.location.pathname.startsWith('/dev/twin-ui')

if (isStudioProcess || isCombinedStudioRoute) {
  initTwinThemeFromStorage()
} else {
  sanitizeStaleBusinessStorage()
  applyTwinThemeToDom(INDUSTRIAL_HUD_TOKENS, 'comfortable')
}

const app = createApp(App)

app.use(createPinia())
app.use(router)

app.mount('#app')
