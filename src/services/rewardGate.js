// From ai-human-scanner (src/services/rewardGate.js). Changed: the comment names this app's locked readings.
import { isStoreApp } from '../utils/platform.js'
import { unlocksAfter } from '../utils/reward.js'

// Opens the longer readings behind the "더 자세한 풀이" button.
// In the store app, when the ad plugin is present, a rewarded ad comes first. On the website, and in an
// app build without the plugin, the details open at once.
let ads
const load = () => ads ??= isStoreApp(window) ? import('./rewardedAd.js').catch(() => null) : Promise.resolve(null)

export const rewardGate = {
  // Whether this app shows ads at all. The button says so even while no ad is loaded yet.
  async hasAds() {
    return Boolean((await load())?.available())
  },
  // Loads an ad ahead of time. Resolves true when "details" will show it, so the button can say so.
  async prepare() {
    const module = await load()
    if (!module?.available()) return false
    try {
      await module.preload()
      return true
    } catch {
      return false
    }
  },
  // Resolves true when the details may open.
  async unlock(adReady) {
    if (!adReady) return true
    let outcome
    try {
      outcome = await (await load()).show()
    } catch {
      outcome = 'unavailable'
    }
    return unlocksAfter(outcome)
  }
}
