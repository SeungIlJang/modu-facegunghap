// From ai-human-scanner (tests/liveUpdate.test.js), unchanged.
import test from 'node:test'
import assert from 'node:assert/strict'
import { shouldUpdate, updateDecision, updateMessage, updateNote, versionLabel } from '../src/utils/liveUpdate.js'

const own = { version: 'aaa', nativeApi: 1 }
const url = 'https://example.com/ota/bundle-bbb.zip'
const checksum = 'c'.repeat(64)

test('the store app updates only to a different bundle built for the same native shell', () => {
  assert.equal(shouldUpdate(own, { version: 'bbb', nativeApi: 1, url, checksum }), true)
  assert.equal(shouldUpdate(own, { version: 'aaa', nativeApi: 1, url, checksum }), false)
  assert.equal(shouldUpdate(own, { version: 'bbb', nativeApi: 2, url, checksum }), false)
})

test('a missing or incomplete version file never triggers an update', () => {
  assert.equal(shouldUpdate(null, { version: 'bbb', nativeApi: 1, url, checksum }), false)
  assert.equal(shouldUpdate(own, null), false)
  assert.equal(shouldUpdate(own, { version: 'bbb', nativeApi: 1, checksum }), false)
  assert.equal(shouldUpdate(own, { version: 'bbb', nativeApi: 1, url }), false)
  assert.equal(shouldUpdate({ nativeApi: 1 }, { version: 'bbb', nativeApi: 1, url, checksum }), false)
})

test('the home screen says what the update is doing, and nothing when there is no update', () => {
  assert.equal(updateMessage({ status: 'idle', percent: null }), '')
  assert.match(updateMessage({ status: 'downloading', percent: 41.6 }), /받는 중.*42%/)
  // The plugin may not report progress, or may report something unusable.
  for (const percent of [null, undefined, NaN, -5, 250]) assert.equal(updateMessage({ status: 'downloading', percent }), '새 버전을 받는 중이에요…')
  assert.match(updateMessage({ status: 'applying', percent: 100 }), /적용하는 중/)
  assert.match(updateMessage({ status: 'ready', percent: 100 }), /다음에 앱을 열 때/)
})

test('the store app is recognized by the bridge the native shell injects, before Capacitor\'s library loads', async () => {
  const { isStoreApp } = await import('../src/utils/platform.js')
  assert.equal(isStoreApp({ androidBridge: {} }), true, 'Android WebView')
  assert.equal(isStoreApp({ webkit: { messageHandlers: { bridge: {} } } }), true, 'iOS WKWebView')
  // The injected Capacitor object has no isNativePlatform until @capacitor/core runs.
  assert.equal(isStoreApp({ androidBridge: {}, Capacitor: {} }), true)
  assert.equal(isStoreApp({ Capacitor: { isNativePlatform: () => true } }), true)
  // A browser: Safari has webkit.messageHandlers without Capacitor's bridge handler.
  assert.equal(isStoreApp({}), false)
  assert.equal(isStoreApp({ webkit: { messageHandlers: {} } }), false)
  assert.equal(isStoreApp({ Capacitor: { isNativePlatform: () => false } }), false)
})

test('every reason for not updating is named, so a stuck app can say why', () => {
  const latest = { version: 'bbb', nativeApi: 1, url, checksum }
  assert.deepEqual(updateDecision(own, latest), { update: true, reason: 'newer' })
  assert.equal(updateDecision(null, latest).reason, 'no-own')
  assert.equal(updateDecision(own, null).reason, 'no-latest')
  assert.equal(updateDecision(own, { ...latest, checksum: undefined }).reason, 'no-checksum')
  assert.equal(updateDecision(own, { ...latest, nativeApi: 2 }).reason, 'native-mismatch')
  assert.equal(updateDecision(own, { ...latest, version: 'aaa' }).reason, 'same')
  for (const reason of ['no-own', 'no-latest', 'no-checksum', 'native-mismatch']) {
    assert.ok(updateNote({ status: 'blocked', error: reason }).length > 5, reason)
  }
  assert.match(updateNote({ status: 'blocked', error: 'native-mismatch' }), /스토어/)
})

test('the version line shows the bundle, its build time and the app version, and reports failures', () => {
  const built = new Date(2026, 11, 4, 9, 5).toISOString()
  assert.equal(versionLabel({ version: '4e928d5e6e90a1a6', built, native: '1.0.1' }), '버전 4e928d5e · 12월 4일 09:05 빌드 · 앱 1.0.1')
  assert.equal(versionLabel({ version: '4e928d5e6e90a1a6', built: null, native: null }), '버전 4e928d5e')
  assert.equal(versionLabel({ version: '4e928d5e6e90a1a6', built: 'not a date', native: null }), '버전 4e928d5e')
  assert.equal(versionLabel({ version: null, built, native: '1.0.1' }), '')
  assert.equal(updateNote({ status: 'idle', error: '' }), '')
  assert.equal(updateNote({ status: 'current', error: '' }), '최신 버전입니다')
  assert.match(updateNote({ status: 'checking', error: '' }), /확인 중/)
  assert.equal(updateNote({ status: 'failed', error: 'Checksum required' }), '업데이트 실패: Checksum required')
  assert.equal(updateNote({ status: 'failed', error: '' }), '업데이트 실패')
})
