// From ai-human-scanner (src/services/rewardedAd.js), unchanged.
import { Capacitor, registerPlugin } from '@capacitor/core'
import { adUnitFor } from '../utils/reward.js'

// Loaded only inside the store app. The native side is @capacitor-community/admob. It is called by name
// so that this web code does not pull the plugin into a native build on its own: an app built with the
// plugin but without an AdMob app ID in its manifest crashes on launch, so adding it is the wrapper's step.
const AdMob = registerPlugin('AdMob')
const unit = adUnitFor(Capacitor.getPlatform(), __ADS__)
// Event names from the plugin's RewardAdPluginEvents.
const REWARDED = 'onRewardedVideoAdReward', DISMISSED = 'onRewardedVideoAdDismissed', FAILED_TO_SHOW = 'onRewardedVideoAdFailedToShow'
const GIVE_UP_AFTER = 120000
let initialized

// An older app shell without the plugin still receives this bundle over the air, so check before every use.
export const available = () => Boolean(unit) && Capacitor.isPluginAvailable('AdMob')

export async function preload() {
  await (initialized ??= AdMob.initialize({}))
  await AdMob.prepareRewardVideoAd(unit)
}

// Resolves 'rewarded' or 'dismissed'. Rejects when the ad cannot be shown.
export async function show() {
  let rewarded = false
  const handles = []
  try {
    const closed = new Promise((resolve, reject) => {
      handles.push(AdMob.addListener(REWARDED, () => { rewarded = true }))
      handles.push(AdMob.addListener(DISMISSED, resolve))
      handles.push(AdMob.addListener(FAILED_TO_SHOW, event => reject(new Error(event?.message ?? 'The ad failed to show.'))))
      setTimeout(() => reject(new Error('The ad did not report back.')), GIVE_UP_AFTER)
    })
    // The call itself resolves when the reward is earned and rejects when there is nothing to show.
    // Dismissal comes as an event, and does not say whether the reward was earned.
    const earned = AdMob.showRewardVideoAd().then(() => { rewarded = true })
    await Promise.race([closed, earned.then(() => closed)])
    return rewarded ? 'rewarded' : 'dismissed'
  } finally {
    for (const handle of handles) Promise.resolve(handle).then(listener => listener?.remove?.()).catch(() => {})
  }
}
