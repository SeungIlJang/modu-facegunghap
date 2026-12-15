import { createApp } from 'vue'
import App from './App.vue'
import router from './router/index.js'
import './styles/fonts.css'
import './styles/tokens.css'
import './styles/app.css'
import { isStoreApp } from './utils/platform.js'
import { loadVersion } from './stores/update.js'

// As in ai-human-scanner. Settings shows which bundle is running, on the website and in the app alike.
const version = loadVersion()

if (isStoreApp(window)) {
  // The store app updates its bundle over the air from the website (docs/RELEASE.md). Every outcome is recorded.
  Promise.all([import('./services/liveUpdate.js'), version]).then(([{ startLiveUpdate }, own]) => startLiveUpdate(own)).catch(() => {})
} else if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  // The website caches itself and the face model with a service worker. The store app must not, or it would keep
  // serving an old bundle; its files are already on the device.
  window.addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL }).catch(() => {}))
}
createApp(App).use(router).mount('#app')
