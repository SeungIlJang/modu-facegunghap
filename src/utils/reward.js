// From ai-human-scanner (src/utils/reward.js), unchanged.
// Rules for the rewarded ad behind the "details" button. Kept free of browser and plugin code so they can be tested.

// Google's public sample ad units. They always serve ads labeled as tests and earn nothing.
const TEST_UNITS = {
  android: 'ca-app-pub-3940256099942544/5224354917',
  ios: 'ca-app-pub-3940256099942544/1712485313'
}

// Which ad unit to load, or null when this platform should show no ad.
// `ads` is the "ads" block of package.json: { testing, android: { rewarded }, ios: { rewarded } }.
export function adUnitFor(platform, ads) {
  if (!TEST_UNITS[platform]) return null
  if (ads?.testing) return { adId: TEST_UNITS[platform], isTesting: true }
  const own = ads?.[platform]?.rewarded
  return own ? { adId: own, isTesting: false } : null
}

// Whether the details open after an attempt to show the ad.
// - 'rewarded': the user watched to the end.
// - 'dismissed': the user closed the ad early. The reward was stated up front, so nothing opens.
// - 'unavailable': the ad could not be loaded or shown. That is not the user's doing, so the details open.
export function unlocksAfter(outcome) {
  return outcome !== 'dismissed'
}
