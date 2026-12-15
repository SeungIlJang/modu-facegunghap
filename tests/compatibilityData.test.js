import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import data from '../src/data/compatibility-rules.json' with { type: 'json' }
import faceData from '../src/data/physiognomy-rules.json' with { type: 'json' }
import { traitSpans } from '../src/services/faceValues.js'
import { computeCompatibility } from '../src/services/compatibilityResult.js'
import { randomPerson, randomSource } from './helpers/faces.js'

const doc = readFileSync(new URL('../docs/COMPATIBILITY_RULES.md', import.meta.url), 'utf8')
const cells = line => line.split('|').slice(1, -1).map(cell => cell.trim())
const section = (start, end) => doc.slice(doc.indexOf(start), end ? doc.indexOf(end) : undefined)

// Section 1.1: key, name, base, largest range.
const traitRows = section('### 1.1', '### 1.2').split('\n').filter(line => /^\| [a-z]/.test(line)).map(cells)
const nameToKey = Object.fromEntries([...traitRows.map(([key, name]) => [name, key]), ...data.fortunes.map(item => [item.label, item.key])])
const kindToKey = Object.fromEntries(data.kinds.map(kind => [kind.label, kind.key]))
const axisToKey = Object.fromEntries(data.axes.map(axis => [axis.label, axis.key]))
const categoryOrder = ['love', 'business', 'friends', 'family']

// Section 3: one table per axis, headed "### 3.n <axis>".
const docRules = []
for (const block of section('## 3. 규칙', '## 4.').split(/^### 3\.\d+ /m).slice(1)) {
  const axis = axisToKey[block.split('\n')[0].trim()]
  for (const line of block.split('\n').filter(line => /^\| [SF]\d\d /.test(line))) {
    const [id, name, inputs, kind, weights, good, caution] = cells(line)
    docRules.push({ id, axis, name, inputs: inputs.split(' × ').map(item => nameToKey[item]), kind: kindToKey[kind],
      weights: Object.fromEntries(weights.split('/').map((value, i) => [categoryOrder[i], Number(value)])),
      good: good === '(없음)' ? undefined : good, caution: caution === undefined || caution === '(없음)' ? undefined : caution })
  }
}

test('the rule file matches the rules table, rule by rule', () => {
  assert.equal(docRules.length, 28)
  assert.deepEqual(docRules.map(rule => rule.id), data.rules.map(rule => rule.id))
  for (const [i, rule] of data.rules.entries()) {
    const fromDoc = docRules[i]
    assert.deepEqual({ axis: rule.axis, name: rule.name, inputs: rule.inputs, kind: rule.kind, weights: rule.weights },
      { axis: fromDoc.axis, name: fromDoc.name, inputs: fromDoc.inputs, kind: fromDoc.kind, weights: fromDoc.weights }, rule.id)
    assert.equal(rule.gist.good, fromDoc.good, `${rule.id} good`)
    // The rules with a separate both-low case split the table's sentence in two.
    if (!rule.gist.cautionLow) assert.equal(rule.gist.caution, fromDoc.caution, `${rule.id} caution`)
  }
})

test('the axis weights match section 4 and the largest ranges match section 1.1', () => {
  const rows = section('## 4.', '## 5.').split('\n').filter(line => /^\| [^-축]/.test(line)).map(cells)
  for (const [label, ...weights] of rows) {
    const axis = data.axes.find(item => item.label === label)
    assert.deepEqual(categoryOrder.map(key => axis.weights[key]), weights.map(Number), label)
  }
  assert.equal(rows.length, data.axes.length)
  const spans = traitSpans(faceData)
  for (const [key, , , range] of traitRows) assert.equal(spans[key], Number(range), key)
})

test('every rule is well formed and every category uses every axis', () => {
  const valueKeys = new Set([...data.traits, ...data.fortunes].map(item => item.key))
  for (const rule of data.rules) {
    assert.ok(rule.inputs.every(key => valueKeys.has(key)), rule.id)
    assert.equal(rule.inputs.length, ['crossBoost', 'crossWarn'].includes(rule.kind) ? 2 : 1, rule.id)
    for (const key of categoryOrder) assert.ok(Number.isInteger(rule.weights[key]) && rule.weights[key] >= 0 && rule.weights[key] <= 3, rule.id)
  }
  for (const key of categoryOrder) for (const axis of data.axes) {
    assert.ok(data.rules.some(rule => rule.axis === axis.key && rule.weights[key] > 0), `${axis.key} in ${key}`)
  }
  for (const key of valueKeys) assert.ok(data.constants.spread[key] > 0, key)
})

test('every rule has the text for each case it can produce', () => {
  // Which signs a kind can take: [can be good, can be a caution, has a separate both-low caution].
  const cases = { similar: [1, 1], both: [1, 1, 1], bothHigh: [1, 0], clash: [0, 1], eitherHigh: [1, 1], opposite: [1, 1, 1], crossBoost: [1, 0], crossWarn: [0, 1] }
  for (const rule of data.rules) {
    const [good, caution, low] = cases[rule.kind]
    if (good) assert.ok(rule.gist.good, `${rule.id} good`)
    if (caution) assert.ok(rule.gist.caution, `${rule.id} caution`)
    if (low) assert.ok(rule.gist.cautionLow, `${rule.id} both low`)
  }
})

test('the classical passages are exactly those of ai-human-scanner', () => {
  const quotes = data => new Set(data.rules.flatMap(rule => ['high', 'mid', 'low'].map(band => rule[band]?.quote).filter(Boolean)))
  const ours = quotes(faceData)
  const original = new URL('../../ai-human-scanner/src/data/physiognomy-rules.json', import.meta.url)
  if (existsSync(original)) assert.deepEqual([...ours].sort(), [...quotes(JSON.parse(readFileSync(original, 'utf8')))].sort())
  // Every passage a result can show comes from that file.
  const next = randomSource(7)
  for (let i = 0; i < 60; i++) {
    const result = computeCompatibility(randomPerson(next, `a${i}`), randomPerson(next, `b${i}`), categoryOrder[i % 4])
    for (const part of result.parts) for (const side of [part.a, part.b]) if (side.quote) assert.ok(ours.has(side.quote), side.quote)
  }
})

test('the result has the shape in docs/DATA_SHAPE.md', () => {
  const next = randomSource(99)
  const keysOf = item => Object.keys(item).sort()
  for (let i = 0; i < 40; i++) {
    const result = computeCompatibility(randomPerson(next, `a${i}`), randomPerson(next, `b${i}`), categoryOrder[i % 4])
    assert.deepEqual(keysOf(result), ['best', 'category', 'categoryLabel', 'caution', 'fortunes', 'grade', 'gradeDescription', 'gradeLevel', 'locked', 'parts', 'score', 'summary', 'traits'])
    for (const point of [result.best, result.caution]) {
      assert.deepEqual(keysOf(point), ['basis', 'key', 'reading', 'title'])
      if (point.basis) {
        assert.ok(['trait', 'part', 'a', 'b'].every(key => key in point.basis))
        assert.ok(Number.isInteger(point.basis.a) && Number.isInteger(point.basis.b))
      } else assert.equal(point.key, 'none')
    }
    assert.ok(result.traits.length <= 15)
    for (const item of result.traits) {
      assert.deepEqual(keysOf(item), ['a', 'b', 'key', 'label', 'reading', 'relation', 'rule'])
      assert.ok(['잘 맞음', '부딪힘', '채워줌'].includes(item.relation))
    }
    assert.deepEqual(result.fortunes.map(item => item.key), ['wealth', 'career', 'power', 'lateLuck', 'people'])
    for (const item of result.fortunes) assert.ok(['key', 'label', 'a', 'b', 'reading'].every(key => key in item))
    for (const part of result.parts) {
      assert.ok(part.key && part.part)
      for (const side of [part.a, part.b]) {
        assert.ok('band' in side && 'reading' in side)
        if (side.quote) assert.ok(side.source && side.sourceUrl && 'quoteMeaning' in side)
      }
    }
    assert.ok(result.locked.length <= data.constants.lockedMax)
    for (const item of result.locked) assert.ok(item.title && item.reading)
  }
})
