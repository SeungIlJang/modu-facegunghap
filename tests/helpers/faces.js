// Repeatable made-up faces for tests. Each measurement lands somewhere across (and a little beyond) the span the
// ai-human-scanner rules expect. These are not a real distribution of faces.
import rules from '../../src/data/physiognomy-rules.json' with { type: 'json' }
import { buildPerson } from '../../src/services/faceValues.js'

export const reference = Object.fromEntries(rules.rules.flatMap(rule =>
  rule.sections ? rule.sections.map(key => [key, rule.sectionScales[key][0]]) : [[rule.metric, rule.center]]))
const spanOf = key => rules.rules.find(rule => rule.metric === key)?.span ?? rules.rules.find(rule => rule.sections?.includes(key)).sectionScales[key][1]

export function randomSource(seed) {
  let state = seed >>> 0 || 1
  return () => (state = (state * 1103515245 + 12345) % 2147483648) / 2147483648
}
export function randomMetrics(next, reach = 1.2) {
  return Object.fromEntries(Object.entries(reference).map(([key, value]) => [key, Math.round((value + (next() * 2 - 1) * reach * spanOf(key)) * 10) / 10]))
}
export function randomPerson(next, id) {
  return buildPerson({ id, photoId: id, portrait: '', metrics: randomMetrics(next) })
}
