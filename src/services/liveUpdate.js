// From ai-human-scanner (src/services/liveUpdate.js). Changed: "idle" means no face of either person in memory.
import { CapacitorUpdater as updater } from '@capgo/capacitor-updater'
import router from '../router/index.js'
import { session } from '../stores/session.js'
import { update } from '../stores/update.js'
import { updateDecision } from '../utils/liveUpdate.js'

const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
// Reloading is safe only while the user is on the home screen with nobody's face in memory.
const onIdleHome = () => router.currentRoute.value.path === '/' && !session.people.a && !session.people.b && !session.group
const readLatest = () => fetch(`${__SITE_URL__}ota/latest.json`, { cache: 'no-store' })
  .then(response => response.ok ? response.json() : null).catch(() => null)

// Runs only inside the store app. The native side is @capgo/capacitor-updater with autoUpdate off.
// `own` is the running bundle's version file. Every outcome is recorded in the update store so that the
// home screen can say what happened; a failure never stops the app, and the current bundle keeps working.
export async function startLiveUpdate(own) {
  try {
    // Must come first on every launch: without it the plugin rolls a new bundle back as broken.
    await updater.notifyAppReady()
    update.status = 'checking'
    updater.current().then(info => { update.native = info?.native ?? null }).catch(() => {})
    const latest = await readLatest()
    const decision = updateDecision(own, latest)
    if (!decision.update) {
      update.status = decision.reason === 'same' ? 'current' : 'blocked'
      update.error = decision.reason === 'same' ? '' : decision.reason
      return
    }
    update.status = 'downloading'
    const progress = await updater.addListener('download', event => { update.percent = event?.percent ?? null })
    // The plugin verifies the zip against this SHA-256 before extracting it, and fails without one.
    const bundle = await updater.download({ url: latest.url, version: latest.version, checksum: latest.checksum })
    progress?.remove?.()
    if (onIdleHome()) {
      update.status = 'applying'
      // Leave the message on screen long enough to read, then check again that nothing was started.
      await wait(1200)
      // set() swaps the bundle and reloads the app. Nothing after it runs.
      if (onIdleHome()) return await updater.set({ id: bundle.id })
    }
    // In the middle of a comparison: apply on the next launch or return from the background instead.
    await updater.next({ id: bundle.id })
    update.status = 'ready'
  } catch (error) {
    update.status = 'failed'
    update.error = String(error?.message ?? error).slice(0, 140)
  }
}
