// Builds the result the screens show (docs/DATA_SHAPE.md) from the calculation in compatibilityEngine.js.
// The compatibility parts (score, grade, points, relations) are this app's game rules. The feature readings and
// classical passages in `parts` are each one person's own reading from ai-human-scanner; they are shown side by
// side as the basis, never as something the text says about the pair.
import rules from '../data/compatibility-rules.json' with { type: 'json' }
import texts from '../data/compatibility-texts.json' with { type: 'json' }
import { inputsFor, pickPoints, relationOf, scorePair, strongestPart, textCase } from './compatibilityEngine.js'

// The rules table and the texts written for it (compatibility-texts.json) travel together as one data object.
export const ruleData = { ...rules, texts }

export class SameFaceError extends Error { constructor() { super('same-photo'); this.code = 'same-photo' } }

// The same photo, or two photos with identical measurements, is one face. No compatibility is given for it.
export function isSameFace(personA, personB) {
  if (personA.photoId && personA.photoId === personB.photoId) return true
  const a = personA.values?.metrics, b = personB.values?.metrics
  if (!a || !b) return false
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every(key => a[key] === b[key])
}

// The written text for one rule in one case and category (compatibility-texts.json). The tests require one for every
// rule, category and case; the gist from the rules table is only a guard for data passed in without texts.
export function textFor(rule, kase, category, data) {
  return data.texts?.rules?.[rule.id]?.[category]?.[kase] ?? rule.gist[kase] ?? rule.gist.caution ?? ''
}
// The longer reading opened behind the ad: the short text followed by the rule's detail for that case.
export function detailFor(rule, kase, category, data) {
  const detail = data.texts?.details?.[rule.id]?.[kase]
  return [textFor(rule, kase, category, data), detail].filter(Boolean).join(' ')
}
const plain = (data, key) => data.texts[key]

export function computeCompatibility(personA, personB, category, data = ruleData) {
  if (isSameFace(personA, personB)) throw new SameFaceError()
  const categoryInfo = data.categories.find(item => item.key === category) ?? data.categories[0]
  const pair = scorePair(personA, personB, categoryInfo.key, data)
  const labels = Object.fromEntries([...data.traits, ...data.fortunes].map(item => [item.key, item.label]))
  const isFortune = key => data.fortunes.some(item => item.key === key)
  const shown = (person, key) => isFortune(key) ? person.scores.fortunes[key] : person.scores.traits[key]
  const caseOf = item => textCase(item.rule, item.result.s, pair.va, pair.vb)
  const reading = item => textFor(item.rule, caseOf(item), categoryInfo.key, data)

  // The feature behind each person's side of a rule, and the readings of those features.
  const partKeys = []
  const partsOf = item => {
    const inputs = inputsFor(item)
    const a = strongestPart(personA, inputs.a), b = strongestPart(personB, inputs.b)
    for (const key of [a, b]) if (key && !partKeys.includes(key)) partKeys.push(key)
    return { a, b }
  }
  const partTitle = (person, key) => person.scores.readings.find(reading => reading.key === key)?.title ?? ''
  const basisOf = item => {
    const inputs = inputsFor(item), parts = partsOf(item)
    const titleA = partTitle(personA, parts.a), titleB = partTitle(personB, parts.b)
    return {
      trait: inputs.a === inputs.b ? labels[inputs.a] : `${labels[inputs.a]} · ${labels[inputs.b]}`,
      ...(inputs.a !== inputs.b ? { traitA: labels[inputs.a], traitB: labels[inputs.b] } : {}),
      part: titleA === titleB ? titleA : `${titleA} / ${titleB}`,
      a: shown(personA, inputs.a), b: shown(personB, inputs.b)
    }
  }
  const point = item => ({ key: item.rule.id, title: item.rule.name, reading: reading(item), basis: basisOf(item) })

  const { best, caution } = pickPoints(pair.rules, data)
  const { minContribution, minListStrength, lockedMax } = data.constants
  const strongest = items => items.reduce((top, item) => !top || Math.abs(item.contribution) > Math.abs(top.contribution) ? item : top, null)
  const listed = key => strongest(pair.rules.filter(item => item.rule.inputs[0] === key && Math.abs(item.result.s) >= minListStrength))

  const traits = data.traits.map(({ key, label }) => ({ key, label, item: listed(key) }))
    .filter(entry => entry.item)
    .sort((x, y) => Math.abs(y.item.contribution) - Math.abs(x.item.contribution))
    .map(({ key, label, item }) => ({ key, label, a: shown(personA, key), b: shown(personB, key), relation: relationOf(item.rule, item.result.s), reading: reading(item), rule: item.rule.id }))
  const fortunes = data.fortunes.map(({ key, label }) => {
    const item = listed(key)
    return { key, label, a: shown(personA, key), b: shown(personB, key), reading: item ? reading(item) : plain(data, 'fortuneQuiet'), ...(item ? { rule: item.rule.id } : {}) }
  })

  const bestPoint = best ? point(best) : { key: 'none', ...plain(data, 'noBest'), basis: null }
  const cautionPoint = caution ? point(caution) : { key: 'none', ...plain(data, 'noCaution'), basis: null }
  const locked = pair.rules
    .filter(item => item !== best && item !== caution && Math.abs(item.contribution) >= minContribution)
    .sort((x, y) => Math.abs(y.contribution) - Math.abs(x.contribution))
    .slice(0, lockedMax)
    .map(item => { partsOf(item); return { key: item.rule.id, title: item.rule.name, reading: detailFor(item.rule, caseOf(item), categoryInfo.key, data) } })

  const side = (person, key) => {
    const found = person.scores.readings.find(reading => reading.key === key)
    if (!found) return { band: '측정하지 못함', reading: '' }
    return {
      band: found.bandLabel, reading: found.reading,
      ...(found.quote ? { quote: found.quote, quoteMeaning: data.texts?.quoteMeanings?.[found.quote] ?? '', source: found.reference, sourceUrl: found.url } : {})
    }
  }
  const parts = partKeys.map(key => ({ key, part: partTitle(personA, key) || partTitle(personB, key), a: side(personA, key), b: side(personB, key) }))

  return {
    score: pair.score, grade: pair.grade.name, gradeLevel: pair.grade.level,
    gradeDescription: data.texts.grades[pair.grade.level], summary: data.texts.summaries[categoryInfo.key][pair.grade.level],
    category: categoryInfo.key, categoryLabel: categoryInfo.label,
    best: bestPoint, caution: cautionPoint, traits, fortunes, parts, locked
  }
}
