// The compatibility calculation (docs/COMPATIBILITY_RULES.md). Every rule, weight, axis and constant comes from
// src/data/compatibility-rules.json. All of it is this app's own game rule, not the classical text.
// Pure functions: no browser APIs, so the tests and the distribution script run them in Node.
import ruleData from '../data/compatibility-rules.json' with { type: 'json' }
import faceData from '../data/physiognomy-rules.json' with { type: 'json' }

const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
const crossMatch = (a, b) => Math.max(0, Math.min(a[0], b[1]), Math.min(b[0], a[1]))

// The eight kinds of rule (section 2). `a` and `b` are the two people's values in -1..1; for the cross kinds
// they are pairs [X, Y]. Every kind gives the same result when the two people swap, and stays in -1..1.
export const kinds = {
  // Alike is good, different clashes. `width` is the difference that counts as neutral.
  similar: (a, b, c) => clamp(1 - Math.abs(a - b) / c.similarWidth, -1, 1),
  // The lower of the two decides. `bothOffset` (default 0) moves the neutral point.
  both: (a, b, c) => clamp(Math.min(a, b) + (c.bothOffset ?? 0), -1, 1),
  // Good only when both are high.
  bothHigh: (a, b) => Math.max(0, Math.min(a, b)),
  // A clash only when both are high.
  clash: (a, b) => -Math.max(0, Math.min(a, b)),
  // Watch out when either one is high; good when both are low. `offset` moves the neutral point.
  eitherHigh: (a, b, c) => clamp(c.eitherHighOffset - Math.max(a, b), -1, 1),
  // Good when one is high and the other low. Both low counts only partly.
  opposite: (a, b, c) => (a < 0 && b < 0 ? c.oppositeBothLow : 1) * -a * b,
  // One person's X meets the other's Y.
  crossBoost: (a, b) => crossMatch(a, b),
  crossWarn: (a, b) => -crossMatch(a, b)
}
export const crossKinds = new Set(['crossBoost', 'crossWarn'])
// The written cases each kind can produce (see textCase below).
export const kindCases = { similar: ['good', 'caution'], both: ['good', 'caution', 'cautionLow'], bothHigh: ['good'], clash: ['caution'], eitherHigh: ['good', 'caution'], opposite: ['good', 'caution', 'cautionLow'], crossBoost: ['good'], crossWarn: ['caution'] }

// -1..1 values from a person's raw values (section 1.3): n ÷ spread, clamped. Missing values stay null.
export function spreadValues(person, data = ruleData) {
  const raw = { ...person.values.traits, ...person.values.fortunes }
  return Object.fromEntries(Object.entries(raw).map(([key, n]) =>
    [key, Number.isFinite(n) ? clamp(n / data.constants.spread[key], -1, 1) : null]))
}

// One rule for one pair: { s, orientation } or null when a value it needs is missing.
// For cross rules, orientation 'ab' means the first person brings X and the second Y; 'ba' the reverse.
export function ruleScore(rule, va, vb, data = ruleData) {
  const values = side => rule.inputs.map(key => side[key])
  const a = values(va), b = values(vb)
  if ([...a, ...b].some(value => value == null)) return null
  const kind = kinds[rule.kind]
  // A rule's own size constant (default 1) puts rules of different kinds on a comparable scale.
  const sized = s => clamp(s / (data.constants.ruleScale?.[rule.id] ?? 1), -1, 1)
  if (crossKinds.has(rule.kind)) {
    return { s: sized(kind(a, b, data.constants)), orientation: Math.min(a[0], b[1]) >= Math.min(b[0], a[1]) ? 'ab' : 'ba' }
  }
  return { s: sized(kind(a[0], b[0], data.constants)), orientation: null }
}

// Which written case applies: good, caution, or (for the kinds where both being low is its own story) cautionLow.
export function textCase(rule, s, va, vb) {
  if (s > 0) return 'good'
  const [key] = rule.inputs
  if (['both', 'opposite'].includes(rule.kind) && va[key] < 0 && vb[key] < 0) return 'cautionLow'
  return 'caution'
}

// The whole score for one pair in one category (section 5). Returns every rule's part in it.
export function scorePair(personA, personB, category, data = ruleData) {
  const va = spreadValues(personA, data), vb = spreadValues(personB, data)
  const axes = data.axes.map(axis => {
    const rules = data.rules.filter(rule => rule.axis === axis.key && rule.weights[category] > 0)
      .map(rule => ({ rule, weight: rule.weights[category], result: ruleScore(rule, va, vb, data) }))
      .filter(item => item.result)
    const weightSum = rules.reduce((sum, item) => sum + item.weight, 0)
    return { axis, weight: axis.weights[category], rules, weightSum, score: weightSum ? rules.reduce((sum, item) => sum + item.weight * item.result.s, 0) / weightSum : null }
  }).filter(axis => axis.score !== null && axis.weight > 0)
  const axisWeightSum = axes.reduce((sum, axis) => sum + axis.weight, 0)
  const T = axisWeightSum ? axes.reduce((sum, axis) => sum + axis.weight * axis.score, 0) / axisWeightSum : 0
  // A rule's contribution is its exact share of T, so the contributions add up to T.
  const rules = axes.flatMap(axis => axis.rules.map(item => ({
    ...item, axis: axis.axis.key,
    contribution: axis.weight / axisWeightSum * item.weight * item.result.s / axis.weightSum
  })))
  const { tCenter, tScale } = data.constants
  const score = Math.round(60 + 40 * clamp((T - tCenter[category]) / tScale[category], -1, 1))
  return { T, score, grade: gradeFor(score, data), axes: axes.map(axis => ({ key: axis.axis.key, score: axis.score, weight: axis.weight })), rules, va, vb }
}

// Grades are listed from the highest threshold down.
export const gradeFor = (score, data = ruleData) => data.grades.find(grade => score >= grade.min) ?? data.grades.at(-1)

// The best point and the point to watch (section 5.1): the largest and smallest contribution beyond the threshold.
export function pickPoints(rules, data = ruleData) {
  const { minContribution } = data.constants
  const best = rules.reduce((top, item) => item.contribution >= minContribution && (!top || item.contribution > top.contribution) ? item : top, null)
  const caution = rules.reduce((top, item) => item.contribution <= -minContribution && (!top || item.contribution < top.contribution) ? item : top, null)
  return { best, caution }
}

// The relation shown in the comparison list (section 5.2).
export function relationOf(rule, s) {
  if (s < 0) return '부딪힘'
  return rule.kind === 'crossBoost' || rule.kind === 'opposite' ? '채워줌' : '잘 맞음'
}

// Which trait or fortune each person brings to a rule: the same for both, or X and Y for a cross rule.
export function inputsFor(item) {
  const { rule, result } = item
  if (!crossKinds.has(rule.kind)) return { a: rule.inputs[0], b: rule.inputs[0] }
  return result.orientation === 'ab' ? { a: rule.inputs[0], b: rule.inputs[1] } : { a: rule.inputs[1], b: rule.inputs[0] }
}

// The feature that moved a trait or fortune the most for one person (section 6): |position × weight|.
// Features count toward a fortune with weight 1.
export function strongestPart(person, key, data = faceData) {
  const fortune = data.fortunes.items.find(item => item.key === key)
  const weights = fortune
    ? Object.fromEntries(fortune.rules.map(rule => [rule, 1]))
    : Object.fromEntries(data.rules.filter(rule => rule.traits[key]).map(rule => [rule.key, rule.traits[key]]))
  let top = null
  for (const [rule, weight] of Object.entries(weights)) {
    const at = person.values.positions[rule]
    if (!Number.isFinite(at)) continue
    const size = Math.abs(at * weight)
    if (!top || size > top.size) top = { rule, size }
  }
  return top?.rule ?? null
}
