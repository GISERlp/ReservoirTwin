import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { initTwinThemeFromStorage } from '@twin-ui'
import App from './App.vue'
import router from './app/router'
import './styles/main.css'

initTwinThemeFromStorage()

const app = createApp(App)

app.use(createPinia())
app.use(router)

app.mount('#app')
