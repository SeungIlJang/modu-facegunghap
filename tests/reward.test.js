// From ai-human-scanner (tests/reward.test.js), unchanged.
import test from 'node:test'
import assert from 'node:assert/strict'
import { adUnitFor, unlocksAfter } from '../src/utils/reward.js'

test('test mode always uses Google\'s sample ad units, whatever is configured', () => {
  const ads = { testing: true, android: { rewarded: 'ca-app-pub-1/2' }, ios: { rewarded: '' } }
  assert.deepEqual(adUnitFor('android', ads), { adId: 'ca-app-pub-3940256099942544/5224354917', isTesting: true })
  assert.deepEqual(adUnitFor('ios', ads), { adId: 'ca-app-pub-3940256099942544/1712485313', isTesting: true })
})

test('outside test mode only a configured ad unit is used, and a platform without one shows no ad', () => {
  const ads = { testing: false, android: { rewarded: 'ca-app-pub-1/2' }, ios: { rewarded: '' } }
  assert.deepEqual(adUnitFor('android', ads), { adId: 'ca-app-pub-1/2', isTesting: false })
  assert.equal(adUnitFor('ios', ads), null)
  assert.equal(adUnitFor('android', undefined), null)
})

test('the website never gets an ad unit', () => {
  assert.equal(adUnitFor('web', { testing: true }), null)
  assert.equal(adUnitFor('web', { testing: false, android: { rewarded: 'x' } }), null)
})

test('details open after a watched ad or a failed ad, and stay closed after an ad closed early', () => {
  assert.equal(unlocksAfter('rewarded'), true)
  assert.equal(unlocksAfter('unavailable'), true)
  assert.equal(unlocksAfter('dismissed'), false)
})
