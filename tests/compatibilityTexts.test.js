// The written readings (src/data/compatibility-texts.json): every rule, category and case has its text, and the texts
// follow section 8 of docs/COMPATIBILITY_RULES.md. Also checks that no placeholder text is left on the real screens.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import rules from '../src/data/compatibility-rules.json' with { type: 'json' }
import texts from '../src/data/compatibility-texts.json' with { type: 'json' }
import faceData from '../src/data/physiognomy-rules.json' with { type: 'json' }
import { computeCompatibility, ruleData } from '../src/services/compatibilityResult.js'
import { randomPerson, randomSource } from './helpers/faces.js'

const casesOf = { similar: ['good', 'caution'], both: ['good', 'caution', 'cautionLow'], bothHigh: ['good'], clash: ['caution'], eitherHigh: ['good', 'caution'], opposite: ['good', 'caution', 'cautionLow'], crossBoost: ['good'], crossWarn: ['caution'] }
const activeCategories = rule => Object.entries(rule.weights).filter(([, weight]) => weight > 0).map(([key]) => key)
const categoryKeys = rules.categories.map(item => item.key)

// Every compatibility text with a label saying where it is, and whether it is a caution.
function allTexts() {
  const list = []
  for (const [id, byCategory] of Object.entries(texts.rules)) for (const [category, byCase] of Object.entries(byCategory)) for (const [kase, text] of Object.entries(byCase)) list.push({ where: `rules.${id}.${category}.${kase}`, text, caution: kase !== 'good' })
  for (const [id, byCase] of Object.entries(texts.details)) for (const [kase, text] of Object.entries(byCase)) list.push({ where: `details.${id}.${kase}`, text, caution: kase !== 'good' })
  for (const [level, text] of Object.entries(texts.grades)) list.push({ where: `grades.${level}`, text })
  for (const [category, byLevel] of Object.entries(texts.summaries)) for (const [level, text] of Object.entries(byLevel)) list.push({ where: `summaries.${category}.${level}`, text })
  for (const grade of rules.grades) list.push({ where: `grade name ${grade.level}`, text: grade.name })
  list.push({ where: 'noBest', text: `${texts.noBest.title} ${texts.noBest.reading}` })
  list.push({ where: 'noCaution', text: texts.noCaution.reading, caution: true }, { where: 'noCaution.title', text: texts.noCaution.title })
  list.push({ where: 'fortuneQuiet', text: texts.fortuneQuiet })
  return list
}

test('every rule has a text for each active category and each case of its kind, and no extra ones', () => {
  assert.deepEqual(Object.keys(texts.rules).sort(), rules.rules.map(rule => rule.id).sort())
  let count = 0
  for (const rule of rules.rules) {
    const cases = casesOf[rule.kind], categories = activeCategories(rule)
    assert.deepEqual(Object.keys(texts.rules[rule.id]).sort(), [...categories].sort(), `${rule.id} categories`)
    for (const category of categories) {
      assert.deepEqual(Object.keys(texts.rules[rule.id][category]).sort(), [...cases].sort(), `${rule.id}.${category} cases`)
      count += cases.length
    }
    assert.deepEqual(Object.keys(texts.details[rule.id] ?? {}).sort(), [...cases].sort(), `${rule.id} detail cases`)
  }
  assert.equal(count, 138)
  assert.equal(Object.keys(texts.details).length, rules.rules.length)
})

test('grades, category summaries and the fallback texts are all written', () => {
  assert.deepEqual(Object.keys(texts.grades).sort(), ['1', '2', '3', '4', '5'])
  assert.deepEqual(Object.keys(texts.summaries).sort(), [...categoryKeys].sort())
  for (const category of categoryKeys) assert.deepEqual(Object.keys(texts.summaries[category]).sort(), ['1', '2', '3', '4', '5'])
  assert.equal(new Set(rules.grades.map(grade => grade.name)).size, 5)
  for (const grade of rules.grades) assert.doesNotMatch(grade.name, /^\d단계$/)
  for (const key of ['noBest', 'noCaution']) assert.ok(texts[key].title && texts[key].reading, key)
  assert.ok(texts.fortuneQuiet)
})

test('texts differ by category and are more than the gist of the rules table', () => {
  const gists = new Set(rules.rules.flatMap(rule => Object.values(rule.gist)))
  const short = allTexts().filter(item => item.where.startsWith('rules.'))
  for (const { where, text } of short) assert.ok(!gists.has(text), `${where} is just the gist`)
  for (const rule of rules.rules) {
    const seen = activeCategories(rule).flatMap(category => Object.values(texts.rules[rule.id][category]))
    assert.equal(new Set(seen).size, seen.length, `${rule.id} repeats a text across categories`)
  }
})

// Section 8: no prophecy of parting, death, illness, poverty or failure; no judging words; no gender, age or relationship.
const banned = /이별|이혼|헤어지|헤어져|수명|죽|질병|병|아프|가난|파산|실패|망하|망해|망한|거짓말|못된|사기|남자|여자|남편|(?<![가-힣])아내|부부|엄마|아빠|부모|자식|아들|딸|오빠|언니|누나|형님|남친|여친|애인|나이|연상|연하|그녀/
test('no banned expressions in the compatibility texts', () => {
  for (const { where, text } of allTexts()) assert.doesNotMatch(text, banned, `${where}: ${text}`)
})

test('every caution ends with something the two can do', () => {
  for (const { where, text, caution } of allTexts()) if (caution) assert.match(text, /세요\.$/, `${where}: ${text}`)
})

test('compatibility texts do not cite the book; they are the app\'s own game rule', () => {
  for (const { where, text } of allTexts()) assert.doesNotMatch(text, /옛 책|관상서|책은|책이|《|》|신상전편|원문/, `${where}: ${text}`)
})

test('the light tone: sentences end in the ~요 form', () => {
  for (const { where, text } of allTexts()) if (/[.!?]$/.test(text)) for (const sentence of text.split(/(?<=[.!?])\s+/)) assert.match(sentence, /요[.!?]$|세요\.$|요!$/, `${where}: ${sentence}`)
})

const quotes = faceData.rules.flatMap(rule => ['high', 'mid', 'low'].map(band => rule[band]?.quote).filter(Boolean))
test('every classical quote has a plain meaning, and the meanings speak of one person', () => {
  assert.equal(quotes.length, 34)
  assert.deepEqual(Object.keys(texts.quoteMeanings).sort(), [...quotes].sort())
  for (const [quote, meaning] of Object.entries(texts.quoteMeanings)) {
    assert.match(meaning, /(말|구절)이에요\.$/, quote)
    assert.doesNotMatch(meaning, /두 사람|궁합|둘 다|상대/, `${quote}: ${meaning}`)
  }
})

test('results use the written texts: summary, grade description, fallbacks and the longer locked readings', () => {
  const next = randomSource(404)
  const fallbacks = new Set([texts.noBest.reading, texts.noCaution.reading, texts.fortuneQuiet])
  const written = new Set(allTexts().map(item => item.text))
  for (let i = 0; i < 400; i++) {
    const category = categoryKeys[i % 4]
    const result = computeCompatibility(randomPerson(next, `a${i}`), randomPerson(next, `b${i}`), category, ruleData)
    assert.equal(result.summary, texts.summaries[category][result.gradeLevel])
    assert.equal(result.gradeDescription, texts.grades[result.gradeLevel])
    for (const point of [result.best, result.caution, ...result.traits, ...result.fortunes]) assert.ok(written.has(point.reading) || fallbacks.has(point.reading), point.reading)
    for (const item of result.locked) {
      const short = Object.values(texts.rules[item.key][category]).find(text => item.reading.startsWith(text))
      assert.ok(short && item.reading.length > short.length + 10, `${item.key}: ${item.reading}`)
    }
    for (const part of result.parts) for (const side of [part.a, part.b]) if (side.quote) assert.equal(side.quoteMeaning, texts.quoteMeanings[side.quote])
  }
})

// No placeholder text on the real screens. The developer's preview fixtures (src/mock) never show in a release build.
const placeholder = /mock|임시|TODO|FIXME|lorem/i
test('no placeholder text left in screens, components or the rule data', () => {
  for (const dir of ['views', 'components']) {
    for (const file of readdirSync(new URL(`../src/${dir}/`, import.meta.url))) {
      const source = readFileSync(new URL(`../src/${dir}/${file}`, import.meta.url), 'utf8')
      const template = source.slice(source.indexOf('<template>')).replace(/placeholder="[^"]*"/g, '')
      assert.doesNotMatch(template, placeholder, `src/${dir}/${file}`)
    }
  }
  for (const text of allTexts()) assert.doesNotMatch(text.text, placeholder, text.where)
  for (const rule of rules.rules) for (const gist of Object.values(rule.gist)) assert.doesNotMatch(gist, placeholder, rule.id)
})

// The feature readings come from ai-human-scanner. This app shows them next to a compatibility result, so its copy
// leaves out that app's "거짓말 횟수" score talk (the owner's choice); the classical passages stay as they are.
test('the feature readings shown on the detail screen do not talk about lying', () => {
  const shown = faceData.rules.flatMap(rule => ['high', 'mid', 'low'].map(band => rule[band]?.reading).filter(Boolean))
  assert.ok(shown.length > 30)
  for (const reading of shown) assert.doesNotMatch(reading, /거짓말/, reading)
})
