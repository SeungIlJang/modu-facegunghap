// A shared link carries the result, never the faces: the category, the score, and which rule (with its written
// case) is the best point and which the point to watch. No photo, no measurements, no trait scores, no nicknames.
// The receiving side rebuilds the grade, summary and readings from the rule and text files (docs/DATA_SHAPE.md).
import { ruleData } from './compatibilityResult.js'
import { gradeFor, kindCases } from './compatibilityEngine.js'

const VERSION = 1
const NONE = 255
const CAUTION_CASES = ['caution', 'cautionLow']

const toBase64Url = bytes => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
function fromBase64Url(code) {
  if (typeof code !== 'string' || !/^[A-Za-z0-9_-]+$/.test(code)) return null
  try { return Uint8Array.from(atob(code.replaceAll('-', '+').replaceAll('_', '/')), char => char.charCodeAt(0)) } catch { return null }
}

// Which written case a point's reading is, found by its text in this category.
const caseOf = (data, point, category) => Object.entries(data.texts.rules[point.key]?.[category] ?? {}).find(([, text]) => text === point.reading)?.[0]

export function encodeShare(result, data = ruleData) {
  const categoryIndex = data.categories.findIndex(item => item.key === result.category)
  const ruleIndex = key => { const index = data.rules.findIndex(rule => rule.id === key); return index < 0 ? NONE : index }
  const cautionCase = result.caution.key === 'none' ? NONE : CAUTION_CASES.indexOf(caseOf(data, result.caution, result.category))
  return toBase64Url([VERSION, categoryIndex, result.score, ruleIndex(result.best.key), ruleIndex(result.caution.key), cautionCase < 0 ? 0 : cautionCase])
}

// The shared summary: { score, grade, gradeLevel, gradeDescription, summary, category, categoryLabel, best, caution },
// best and caution being { key, title, reading }. Null for a malformed link or one from another version.
export function decodeShare(code, data = ruleData) {
  const bytes = fromBase64Url(code)
  if (!bytes || bytes.length !== 6 || bytes[0] !== VERSION) return null
  const [, categoryIndex, score, bestIndex, cautionIndex, cautionCase] = bytes
  const category = data.categories[categoryIndex]
  if (!category || score < 20 || score > 100) return null
  // A rule must be used in this category and able to give the case it is shown with.
  const point = (index, kase, fallback) => {
    if (index === NONE) return { key: 'none', ...data.texts[fallback] }
    const rule = data.rules[index]
    if (!rule || !(rule.weights[category.key] > 0) || !kindCases[rule.kind].includes(kase)) return null
    return { key: rule.id, title: rule.name, reading: data.texts.rules[rule.id][category.key][kase] }
  }
  const best = point(bestIndex, 'good', 'noBest')
  const caution = point(cautionIndex, CAUTION_CASES[cautionIndex === NONE ? 0 : cautionCase], 'noCaution')
  if (!best || !caution || (cautionIndex !== NONE && !CAUTION_CASES[cautionCase]) || (bestIndex !== NONE && bestIndex === cautionIndex)) return null
  const grade = gradeFor(score, data)
  return {
    score, grade: grade.name, gradeLevel: grade.level, gradeDescription: data.texts.grades[grade.level],
    summary: data.texts.summaries[category.key][grade.level], category: category.key, categoryLabel: category.label, best, caution
  }
}

// The public address of a shared result: the grade's preview page, which opens #/shared/<code>.
export const shareUrl = (site, result, data = ruleData) => `${site}s/${result.gradeLevel}.html?d=${encodeShare(result, data)}`
