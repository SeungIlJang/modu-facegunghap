import test from 'node:test'
import assert from 'node:assert/strict'
import data from '../src/data/compatibility-rules.json' with { type: 'json' }
import { kinds, crossKinds, gradeFor, ruleScore, scorePair, spreadValues, textCase } from '../src/services/compatibilityEngine.js'
import { computeCompatibility, isSameFace } from '../src/services/compatibilityResult.js'
import { randomPerson, randomSource } from './helpers/faces.js'

const close = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-12, `${message}: ${actual} ≠ ${expected}`)
const defaults = { similarWidth: 1, eitherHighOffset: 0, oppositeBothLow: .5 }

test('each kind of rule gives the value of its formula', () => {
  const c = defaults
  close(kinds.similar(.2, .5, c), .7, 'similar')
  close(kinds.similar(-1, 1, c), -1, 'similar opposite ends')
  close(kinds.similar(.2, .5, { ...c, similarWidth: .5 }), .4, 'similar with a narrower width')
  close(kinds.both(.3, -.2, c), -.2, 'both')
  close(kinds.bothHigh(.3, -.2, c), 0, 'bothHigh with one low')
  close(kinds.bothHigh(.3, .5, c), .3, 'bothHigh')
  close(kinds.clash(.3, .5, c), -.3, 'clash')
  close(kinds.clash(-.3, .5, c), 0, 'clash with one low')
  close(kinds.eitherHigh(-.2, -.5, c), .2, 'eitherHigh both low')
  close(kinds.eitherHigh(.6, -.5, c), -.6, 'eitherHigh one high')
  close(kinds.eitherHigh(.6, -.5, { ...c, eitherHighOffset: .3 }), -.3, 'eitherHigh with an offset')
  close(kinds.opposite(.5, -.4, c), .2, 'opposite')
  close(kinds.opposite(.5, .4, c), -.2, 'opposite both high')
  close(kinds.opposite(-.5, -.4, c), -.1, 'opposite both low counts half')
  close(kinds.crossBoost([.5, -.1], [.2, .6], c), .5, 'crossBoost')
  close(kinds.crossBoost([-.5, .1], [-.2, -.6], c), 0, 'crossBoost never negative')
  close(kinds.crossWarn([.5, -.1], [.2, .6], c), -.5, 'crossWarn')
})

test('every kind stays within -1..1 and gives the same value when the two people swap', () => {
  const grid = Array.from({ length: 11 }, (_, i) => -1 + i * .2)
  for (const c of [defaults, { similarWidth: .4, eitherHighOffset: .4, oppositeBothLow: .5 }, { similarWidth: 1.6, eitherHighOffset: -.4, oppositeBothLow: .5 }]) {
    for (const [name, kind] of Object.entries(kinds)) {
      for (const a of grid) for (const b of grid) {
        if (crossKinds.has(name)) {
          for (const y of [-1, -.3, .4, 1]) {
            const s = kind([a, y], [b, -y], c)
            assert.ok(s >= -1 && s <= 1, `${name} ${s}`)
            close(s, kind([b, -y], [a, y], c), `${name} symmetric`)
          }
        } else {
          const s = kind(a, b, c)
          assert.ok(s >= -1 && s <= 1, `${name} ${s}`)
          close(s, kind(b, a, c), `${name} symmetric`)
        }
      }
    }
  }
})

test('every kind in the rule file has a function', () => {
  assert.deepEqual(data.kinds.map(kind => kind.key).sort(), Object.keys(kinds).sort())
  for (const rule of data.rules) assert.ok(kinds[rule.kind], rule.id)
})

test('the written case follows the sign, and both-low has its own case where the table asks for it', () => {
  const rule = data.rules.find(item => item.id === 'S09')
  assert.equal(textCase(rule, .3, { stubborn: .5 }, { stubborn: -.6 }), 'good')
  assert.equal(textCase(rule, -.3, { stubborn: .5 }, { stubborn: .6 }), 'caution')
  assert.equal(textCase(rule, -.1, { stubborn: -.5 }, { stubborn: -.6 }), 'cautionLow')
})

const next = randomSource(20261214)
const people = Array.from({ length: 80 }, (_, i) => randomPerson(next, `p${i}`))
const pairs = people.slice(0, 40).map((person, i) => [person, people[40 + i]])

test('scores are whole numbers from 20 to 100 and the grade follows the score', () => {
  for (const [a, b] of pairs) for (const { key } of data.categories) {
    const pair = scorePair(a, b, key)
    assert.ok(Number.isInteger(pair.score) && pair.score >= 20 && pair.score <= 100, `${pair.score}`)
    assert.equal(pair.grade, gradeFor(pair.score))
  }
})

test('the contributions of all rules add up to T', () => {
  for (const [a, b] of pairs) for (const { key } of data.categories) {
    const pair = scorePair(a, b, key)
    close(pair.rules.reduce((sum, item) => sum + item.contribution, 0), pair.T, 'sum')
  }
})

test('swapping the two people gives the same result with the sides swapped', () => {
  for (const [a, b] of pairs) for (const { key } of data.categories) {
    const one = computeCompatibility(a, b, key), two = computeCompatibility(b, a, key)
    assert.equal(one.score, two.score)
    assert.equal(one.grade, two.grade)
    assert.equal(one.best.key, two.best.key)
    assert.equal(one.caution.key, two.caution.key)
    assert.deepEqual(one.traits.map(item => [item.key, item.relation, item.a, item.b]), two.traits.map(item => [item.key, item.relation, item.b, item.a]))
    assert.deepEqual(one.locked.map(item => item.key), two.locked.map(item => item.key))
    if (one.best.basis) assert.deepEqual([one.best.basis.a, one.best.basis.b], [two.best.basis.b, two.best.basis.a])
  }
})

test('the same photo or identical measurements give no compatibility', () => {
  const [a, b] = pairs[0]
  assert.throws(() => computeCompatibility(a, { ...b, photoId: a.photoId }, 'love'), { message: 'same-photo' })
  const twin = { ...a, id: 'twin', photoId: 'twin', values: { ...a.values, metrics: { ...a.values.metrics } } }
  assert.ok(isSameFace(a, twin))
  assert.throws(() => computeCompatibility(a, twin, 'love'), { message: 'same-photo' })
  assert.ok(!isSameFace(a, b))
})

test('a trait with no value leaves its rules out and the score still comes out', () => {
  const [a, b] = pairs[1]
  const missing = { ...a, values: { ...a.values, traits: { ...a.values.traits, humor: null } } }
  assert.equal(spreadValues(missing).humor, null)
  for (const { key } of data.categories) {
    const pair = scorePair(missing, b, key)
    assert.ok(!pair.rules.some(item => item.rule.inputs.includes('humor')))
    assert.ok(Number.isFinite(pair.T) && Number.isInteger(pair.score))
  }
  assert.equal(ruleScore(data.rules.find(rule => rule.id === 'S12'), spreadValues(missing), spreadValues(b)), null)
})

test('a rule weighted 0 in a category is not used there, and the axis weights decide T', () => {
  const [a, b] = pairs[2]
  for (const { key } of data.categories) {
    const used = scorePair(a, b, key).rules.map(item => item.rule.id)
    for (const rule of data.rules) assert.equal(used.includes(rule.id), rule.weights[key] > 0, `${rule.id} in ${key}`)
  }
  // With every axis but one weighted 0, T is that axis's score.
  const only = structuredClone(data)
  for (const axis of only.axes) axis.weights.love = axis.key === 'fun' ? 1 : 0
  const pair = scorePair(a, b, 'love', only)
  close(pair.T, pair.axes.find(axis => axis.key === 'fun').score, 'one axis')
  // The categories differ in their weights, so the same pair can score differently.
  const scores = new Set(pairs.flatMap(([x, y]) => data.categories.map(({ key }) => scorePair(x, y, key).T.toFixed(6))))
  assert.ok(scores.size > pairs.length)
})

test('grade boundaries: a score at a boundary gets that grade, one below gets the next', () => {
  const grades = data.grades
  assert.deepEqual(grades.map(grade => grade.min), [...grades.map(grade => grade.min)].sort((x, y) => y - x))
  assert.deepEqual(grades.map(grade => grade.level), [5, 4, 3, 2, 1])
  assert.equal(grades.at(-1).min, 20)
  for (const [i, grade] of grades.entries()) {
    assert.equal(gradeFor(grade.min), grade)
    if (i < grades.length - 1) assert.equal(gradeFor(grade.min - 1), grades[i + 1])
  }
  assert.equal(gradeFor(100), grades[0])
})

test('the best point has the largest contribution and the point to watch the smallest, beyond the threshold', () => {
  const { minContribution } = data.constants
  for (const [a, b] of pairs) for (const { key } of data.categories) {
    const pair = scorePair(a, b, key), result = computeCompatibility(a, b, key)
    const top = pair.rules.reduce((x, y) => y.contribution > x.contribution ? y : x)
    const low = pair.rules.reduce((x, y) => y.contribution < x.contribution ? y : x)
    assert.equal(result.best.key, top.contribution >= minContribution ? top.rule.id : 'none')
    assert.equal(result.caution.key, low.contribution <= -minContribution ? low.rule.id : 'none')
  }
})

test('relations in the comparison list follow the kind and the sign', () => {
  for (const [a, b] of pairs) {
    const pair = scorePair(a, b, 'love'), result = computeCompatibility(a, b, 'love')
    for (const item of result.traits) {
      const { rule, result: { s } } = pair.rules.find(entry => entry.rule.id === item.rule)
      assert.equal(rule.inputs[0], item.key)
      assert.ok(Math.abs(s) >= data.constants.minListStrength)
      assert.equal(item.relation, s < 0 ? '부딪힘' : ['crossBoost', 'opposite'].includes(rule.kind) ? '채워줌' : '잘 맞음')
    }
  }
})

test('"both" moves its neutral point and each rule is divided by its own size, keeping the sign', () => {
  close(kinds.both(.3, -.2, { ...defaults, bothOffset: .26 }), .06, 'both with a neutral point')
  close(kinds.both(-.9, -.9, { ...defaults, bothOffset: -.5 }), -1, 'both stays within -1..1')
  const rule = data.rules.find(item => item.id === 'S10')
  const va = { pride: .3 }, vb = { pride: .5 }
  const sized = (scale) => ruleScore(rule, va, vb, { ...data, constants: { ...data.constants, ruleScale: { S10: scale } } }).s
  close(sized(1), -.3, 'size 1')
  close(sized(.5), -.6, 'size 0.5 doubles')
  close(sized(.2), -1, 'clamped at -1')
  assert.equal(Math.sign(sized(.4)), Math.sign(sized(1)))
})

test('the rule file has a size for every rule and the neutral points', () => {
  const { ruleScale, bothOffset, similarWidth, eitherHighOffset } = data.constants
  assert.deepEqual(Object.keys(ruleScale).sort(), data.rules.map(rule => rule.id).sort())
  for (const [id, size] of Object.entries(ruleScale)) assert.ok(size > 0 && size <= 1, id)
  for (const value of [bothOffset, eitherHighOffset]) assert.ok(Number.isFinite(value) && Math.abs(value) < 1)
  assert.ok(similarWidth > 0)
})
