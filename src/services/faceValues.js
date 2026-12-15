import ruleData from '../data/physiognomy-rules.json' with { type: 'json' }
import { createPhysiognomyScores, position } from './physiognomyScore.js'

// The traits and fortunes the compatibility rules compare (docs/COMPATIBILITY_RULES.md 1.1, 1.2).
// `flirt` is left out: no facial feature moves it.
export const traitKeys = ['kindness', 'mischief', 'wit', 'stubborn', 'swagger', 'jealousy', 'humor', 'loyalty',
  'greed', 'lazy', 'pride', 'innocence', 'playful', 'romance', 'lies']
export const fortuneKeys = ['wealth', 'career', 'power', 'lateLuck', 'people']

// The largest amount a trait can move: the sum of the absolute weights of every feature tied to it.
// Read from the rule file so that it follows any change there.
export function traitSpans(data = ruleData) {
  const spans = Object.fromEntries(traitKeys.map(key => [key, 0]))
  for (const rule of data.rules) for (const [trait, weight] of Object.entries(rule.traits)) if (trait in spans) spans[trait] += Math.abs(weight)
  return spans
}

// The unrounded, unclamped values the compatibility rules start from (COMPATIBILITY_RULES.md 1.3).
// - positions: each feature between its reference (0) and the end of its span (±1), as ai-human-scanner computes it.
// - traits: Σ(position × weight) ÷ Σ|weight|, in -1..1. A feature that could not be measured (only the optional
//   symmetry can be missing) is left out of both sums. A trait with no measured feature is null.
// - fortunes: the average position of the fortune's features, in -1..1, as ai-human-scanner computes it.
export function faceValues(metrics, data = ruleData) {
  const positions = {}
  for (const rule of data.rules) {
    const at = position(rule, metrics)
    if (Number.isFinite(at)) positions[rule.key] = at
  }
  const sums = {}, spans = {}
  for (const rule of data.rules) {
    if (!(rule.key in positions)) continue
    for (const [trait, weight] of Object.entries(rule.traits)) {
      sums[trait] = (sums[trait] ?? 0) + positions[rule.key] * weight
      spans[trait] = (spans[trait] ?? 0) + Math.abs(weight)
    }
  }
  const traits = Object.fromEntries(traitKeys.map(key => [key, spans[key] ? sums[key] / spans[key] : null]))
  const fortunes = Object.fromEntries(data.fortunes.items.filter(item => fortuneKeys.includes(item.key)).map(item => {
    const measured = item.rules.filter(key => key in positions)
    return [item.key, measured.length ? measured.reduce((sum, key) => sum + positions[key], 0) / measured.length : null]
  }))
  return { positions, traits, fortunes }
}

// A 0-100 figure for the comparison bars. The scanner's own scores where it has one; the lie count (1200 ± 600)
// becomes 50 + 50n so that it fits the same bar.
const scannerScore = (scores, key) => {
  const labels = { kindness: '인성 점수', mischief: '못된 점수', wit: '잔머리 지수' }
  if (labels[key]) return scores.highlights.find(item => item.label === labels[key])?.value ?? null
  return scores.additional.find(item => item.key === key)?.value ?? null
}
const toPercent = value => value == null ? null : Math.max(0, Math.min(100, Math.round(50 + 50 * value)))

// One person's result: the ai-human-scanner result, plus the display figures and the raw values for compatibility.
export function buildPerson({ id, photoId, portrait, metrics }, data = ruleData) {
  const scores = createPhysiognomyScores([{ metrics }], data)
  if (!scores) return null
  const values = faceValues(metrics, data)
  scores.traits = Object.fromEntries(traitKeys.map(key => [key, key === 'lies' ? toPercent(values.traits.lies) : scannerScore(scores, key)]))
  scores.fortunes = Object.fromEntries(fortuneKeys.map(key => [key, toPercent(values.fortunes[key])]))
  return { id, photoId, portrait, scores, values: { ...values, metrics: { ...metrics } } }
}
