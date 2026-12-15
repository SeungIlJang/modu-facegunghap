import test from 'node:test'
import assert from 'node:assert/strict'
import { computeCompatibility, ruleData } from '../src/services/compatibilityResult.js'
import { decodeShare, encodeShare, shareUrl } from '../src/services/shareCode.js'
import { randomPerson, randomSource } from './helpers/faces.js'

const categories = ['love', 'business', 'friends', 'family']
const results = (count, seed) => {
  const next = randomSource(seed)
  return Array.from({ length: count }, (_, i) => computeCompatibility(randomPerson(next, `a${i}`), randomPerson(next, `b${i}`), categories[i % 4]))
}

test('a shared link gives back the summary the sender saw', () => {
  let none = 0
  for (const result of results(600, 31)) {
    const shared = decodeShare(encodeShare(result))
    assert.deepEqual(shared, {
      score: result.score, grade: result.grade, gradeLevel: result.gradeLevel, gradeDescription: result.gradeDescription,
      summary: result.summary, category: result.category, categoryLabel: result.categoryLabel,
      best: { key: result.best.key, title: result.best.title, reading: result.best.reading },
      caution: { key: result.caution.key, title: result.caution.title, reading: result.caution.reading }
    })
    if (result.best.key === 'none' || result.caution.key === 'none') none++
  }
  assert.ok(none > 0, 'the fallbacks were exercised')
})

test('the link holds five values and nothing from the faces', () => {
  const [result] = results(1, 5)
  const code = encodeShare(result)
  assert.match(code, /^[A-Za-z0-9_-]{8}$/)
  const url = shareUrl('https://example.com/app/', result)
  assert.equal(url, `https://example.com/app/s/${result.gradeLevel}.html?d=${code}`)
  assert.doesNotMatch(url, /data:|portrait|base64|\d{3,}\.\d/)
})

test('malformed, tampered or other-version links give null', () => {
  const [result] = results(1, 9)
  const code = encodeShare(result)
  const bytes = code => Uint8Array.from(atob(code.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0))
  const encode = list => btoa(String.fromCharCode(...list)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
  const changed = (index, value) => { const list = [...bytes(code)]; list[index] = value; return encode(list) }
  for (const bad of [undefined, '', '!!!', 'abc', code + 'AA', changed(0, 2), changed(1, 9), changed(2, 19), changed(2, 101), changed(3, 200), changed(5, 7)]) {
    assert.equal(decodeShare(bad), null, String(bad))
  }
  // A rule not used in the category (S14 is love only) or a kind without the case is refused.
  const s14 = ruleData.rules.findIndex(rule => rule.id === 'S14'), s02 = ruleData.rules.findIndex(rule => rule.id === 'S02')
  assert.equal(decodeShare(encode([1, 1, 60, s14, 255, 0])), null)
  assert.equal(decodeShare(encode([1, 0, 60, s02, 255, 0])), null)
  assert.ok(decodeShare(encode([1, 0, 60, s14, 255, 0])))
})
