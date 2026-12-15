import test from 'node:test'
import assert from 'node:assert/strict'
import rules from '../src/data/physiognomy-rules.json' with { type: 'json' }
import { buildPerson, faceValues, fortuneKeys, traitKeys, traitSpans } from '../src/services/faceValues.js'
import { createPhysiognomyScores } from '../src/services/physiognomyScore.js'

const reference = Object.fromEntries(rules.rules.flatMap(rule =>
  rule.sections ? rule.sections.map(key => [key, rule.sectionScales[key][0]]) : [[rule.metric, rule.center]]))
// A measurement a given share of the way along each feature's span (sections stay at their reference).
const shifted = share => Object.fromEntries(Object.entries(reference).map(([key, value]) => {
  const rule = rules.rules.find(item => item.metric === key)
  return [key, rule ? value + share * rule.span : value]
}))
// Repeatable pseudo-random measurements across and beyond each span.
function randomMetrics(seed) {
  let state = seed
  const next = () => (state = (state * 1103515245 + 12345) % 2147483648) / 2147483648
  return Object.fromEntries(Object.entries(reference).map(([key, value]) => {
    const rule = rules.rules.find(item => item.metric === key)
    const span = rule ? rule.span : rules.rules.find(item => item.sections?.includes(key)).sectionScales[key][1]
    return [key, value + (next() * 3 - 1.5) * span]
  }))
}

test('the largest range of each trait is computed from the rule file and matches the rules table', () => {
  assert.deepEqual(traitSpans(), {
    kindness: 37, mischief: 32, wit: 28, stubborn: 29, swagger: 20, jealousy: 23, humor: 19, loyalty: 28,
    greed: 17, lazy: 21, pride: 28, innocence: 24, playful: 18, romance: 19, lies: 600
  })
})

test('a face at every reference point gives zero for every trait and fortune except the balance-based ones', () => {
  const { positions, traits, fortunes } = faceValues(reference)
  for (const rule of rules.rules) {
    // The three-section rule scores +1 when every section sits at its reference.
    assert.equal(positions[rule.key], rule.sections ? 1 : 0, rule.key)
  }
  for (const key of ['wit', 'stubborn', 'swagger', 'humor', 'greed', 'pride', 'romance', 'playful']) {
    if (!rules.rules.some(rule => rule.sections && rule.traits[key])) assert.equal(traits[key], 0, key)
  }
  assert.equal(fortunes.wealth, 0)
})

test('values are not rounded or clamped to screen scores and stay within -1..1', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const { traits, fortunes, positions } = faceValues(randomMetrics(seed))
    for (const value of [...Object.values(traits), ...Object.values(fortunes), ...Object.values(positions)]) {
      assert.ok(value >= -1 && value <= 1, `${value}`)
    }
  }
  const { traits } = faceValues(shifted(.137))
  assert.ok(!Number.isInteger(traits.kindness * 100), 'kindness keeps its full precision')
})

test('the trait value is the weighted sum of positions over the largest range', () => {
  const metrics = randomMetrics(7)
  const { positions, traits } = faceValues(metrics)
  const spans = traitSpans()
  for (const key of traitKeys) {
    const sum = rules.rules.reduce((total, rule) => total + (positions[rule.key] ?? 0) * (rule.traits[key] ?? 0), 0)
    assert.ok(Math.abs(traits[key] - sum / spans[key]) < 1e-12, key)
  }
})

test('the sign of a trait follows the screen score of ai-human-scanner', () => {
  const metrics = randomMetrics(11)
  const scores = createPhysiognomyScores([{ metrics }])
  const { traits } = faceValues(metrics)
  const kindness = scores.highlights.find(item => item.label === '인성 점수').value
  assert.equal(Math.sign(Math.round(60 + 37 * traits.kindness) - 60), Math.sign(kindness - 60))
})

test('a missing optional symmetry is left out of the range instead of counting as zero', () => {
  const { symmetry, ...withoutBalance } = shifted(.5)
  const { traits } = faceValues(withoutBalance)
  // romance uses eyeLength, lipThickness, jawWidth and symmetry; without symmetry its range is 13, not 19.
  const expected = (.5 * 3 + .5 * 7 + .5 * -3) / 13
  assert.ok(Math.abs(traits.romance - expected) < 1e-12)
})

test('a person carries the scanner result, 0-100 figures, and the raw values', () => {
  const person = buildPerson({ id: 'p', photoId: 'p', portrait: 'data:', metrics: shifted(.4) })
  for (const key of ['readings', 'highlights', 'additional', 'fortune', 'caution', 'wealth', 'palaces', 'grade', 'traits', 'fortunes']) assert.ok(key in person.scores, key)
  assert.deepEqual(Object.keys(person.scores.traits), traitKeys)
  assert.deepEqual(Object.keys(person.scores.fortunes), fortuneKeys)
  for (const value of [...Object.values(person.scores.traits), ...Object.values(person.scores.fortunes)]) assert.ok(Number.isInteger(value) && value >= 0 && value <= 100)
  assert.equal(person.scores.traits.lies, Math.round(50 + 50 * person.values.traits.lies))
  assert.deepEqual(Object.keys(person.values).sort(), ['fortunes', 'metrics', 'positions', 'traits'])
  assert.equal(buildPerson({ id: 'x', metrics: {} }), null)
})
