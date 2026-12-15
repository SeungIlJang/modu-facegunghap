// From ai-human-scanner (src/stores/update.js), unchanged.
import { reactive } from 'vue'

// Which bundle is running, and where the store app's over-the-air update stands. Shown on the home screen.
// status: 'idle' (website, or not started) | 'checking' | 'current' | 'downloading' | 'applying' | 'ready'
//         | 'blocked' (cannot update; `error` holds the reason code) | 'failed' (`error` holds the message)
export const update = reactive({ status: 'idle', percent: null, version: null, built: null, native: null, error: '' })

// Reads the running bundle's own version file. It exists in every production build, web or app.
export async function loadVersion() {
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}ota-version.json`, { cache: 'no-store' })
    if (!response.ok) return null
    const own = await response.json()
    update.version = own.version ?? null
    update.built = own.built ?? null
    return own
  } catch {
    return null
  }
}
