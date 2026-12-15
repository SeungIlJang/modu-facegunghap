import test from 'node:test'
import assert from 'node:assert/strict'
import { createPhysiognomyScores, scoredTraits } from '../src/services/physiognomyScore.js'
import config from '../src/data/score-config.json' with { type: 'json' }
import rules from '../src/data/physiognomy-rules.json' with { type: 'json' }

const limits = Object.fromEntries(config.scores.map(item => [item.key, item]))
const metricKeys = [...new Set(rules.rules.flatMap(rule => rule.sections ?? [rule.metric]))]
const reference = Object.fromEntries(rules.rules.flatMap(rule =>
  rule.sections ? rule.sections.map(key => [key, rule.sectionScales[key][0]]) : [[rule.metric, rule.center]]))
const score = metrics => createPhysiognomyScores([{ metrics }])
const value = (result, label) => result.highlights.find(item => item.label === label).value
const extra = (result, key) => result.additional.find(item => item.key === key).value

test('the reference face reads as standard everywhere and scores the base values', () => {
  const result = score(reference)
  assert.deepEqual(result.readings.filter(item => item.key !== 'thirdsBalance').map(item => item.band),
    Array(rules.rules.length - 1).fill('mid'))
  // Three sections that all match the reference are as balanced as the rule can express.
  assert.equal(result.readings.find(item => item.key === 'thirdsBalance').band, 'high')
  assert.ok(Math.abs(value(result, '인성 점수') - rules.base.kindness) <= 5)
})

test('each reading follows what the classical passage says about that feature', () => {
  const base = score(reference)
  // 上下俱薄者，妄語: thin lips raise the lie count; thick lips lower it.
  const thinLips = score({ ...reference, lipThickness: 15 })
  const thickLips = score({ ...reference, lipThickness: 42 })
  assert.ok(value(thinLips, '거짓말 횟수') > value(base, '거짓말 횟수'))
  assert.ok(value(thickLips, '거짓말 횟수') < value(base, '거짓말 횟수'))
  assert.equal(thinLips.readings.find(item => item.key === 'lipThickness').quote, '上下俱薄者，妄語')
  // 準頭豐大與人無害 / 準頭尖細好為奸計
  const fullNose = score({ ...reference, noseWidth: 27 })
  const thinNose = score({ ...reference, noseWidth: 16 })
  assert.ok(value(fullNose, '인성 점수') > value(base, '인성 점수'))
  assert.ok(value(thinNose, '잔머리 지수') > value(base, '잔머리 지수'))
  // 中停短促褊塌者，主不仁不義
  assert.ok(value(score({ ...reference, midFace: 35 }), '인성 점수') < value(base, '인성 점수'))
  // 眉長過目，忠直有祿
  assert.ok(extra(score({ ...reference, browLength: 200 }), 'loyalty') > extra(base, 'loyalty'))
  // 昂者氣剛
  assert.ok(extra(score({ ...reference, browTilt: -3 }), 'stubborn') > extra(base, 'stubborn'))
})

test('different faces get visibly different results', () => {
  const round = score({ ...reference, noseWidth: 26, lipThickness: 40, browGap: 26, midFace: 44, lowerFace: 37.3, mouthTilt: 6 })
  const sharp = score({ ...reference, noseWidth: 17, lipThickness: 17, browGap: 16, midFace: 37, lowerFace: 44.3, browTilt: -5, eyeTilt: 7 })
  assert.ok(value(round, '인성 점수') - value(sharp, '인성 점수') >= 20)
  assert.ok(value(sharp, '거짓말 횟수') - value(round, '거짓말 횟수') >= 300)
  assert.notEqual(value(round, '동물 유형'), value(sharp, '동물 유형'))
  const extras = result => result.additional.slice(1).map(item => item.value)
  assert.ok(new Set(extras(sharp)).size >= 6, 'extra scores must not collapse into a few shared values')
})

test('a small measurement change moves scores gradually', () => {
  const baseline = score({ ...reference, noseWidth: 23 })
  const changed = score({ ...reference, noseWidth: 23.1, lowerFace: 40.8 })
  for (const label of ['인성 점수', '못된 점수', '잔머리 지수']) {
    assert.ok(Math.abs(value(baseline, label) - value(changed, label)) <= 1, label)
  }
  assert.ok(Math.abs(value(baseline, '거짓말 횟수') - value(changed, '거짓말 횟수')) <= 5)
})

test('every metric combination, including extreme ratios, yields displayable scores', () => {
  let state = 1
  const random = () => (state = (state * 48271) % 2147483647) / 2147483647
  for (let run = 0; run < 500; run++) {
    // Go far beyond plausible faces so that clamping is exercised.
    const metrics = Object.fromEntries(metricKeys.map(key => [key, run < 2 ? [-40, 300][run] : -30 + random() * 230]))
    const result = score(metrics)
    assert.deepEqual(result, score(metrics))
    assert.equal(result.highlights.length, 6)
    for (const item of result.highlights) {
      if (item.unit === '점') assert.ok(Number.isInteger(item.value) && item.value >= 0 && item.value <= 100, `${item.label} ${item.value}`)
      else if (item.unit === '회') assert.ok(Number.isInteger(item.value) && item.value >= 0, `${item.label} ${item.value}`)
      else assert.ok(item.value, item.label)
    }
    for (const item of result.additional) {
      if (item.key === 'mischiefCount') assert.ok(Number.isInteger(item.value) && item.value >= 0)
      else assert.ok(item.value >= limits[item.key].min && item.value <= limits[item.key].max, `${item.key} ${item.value}`)
    }
    for (const reading of result.readings) assert.ok(reading.reading && reading.measurement, reading.key)
  }
})

test('the rule file is complete: every band has a reading and every score has a rule behind it', () => {
  for (const rule of rules.rules) {
    for (const band of ['high', 'mid', 'low']) assert.ok(rule[band].reading.length > 10, `${rule.key} ${band}`)
    for (const band of ['high', 'low']) {
      assert.ok(rule[band].label, `${rule.key} ${band} label`)
      if (rule[band].quote) assert.ok(rules.source.volumes[rule[band].volume] && rule[band].section, `${rule.key} ${band} reference`)
    }
    assert.ok(rule.span > 0, rule.key)
    for (const trait of Object.keys(rule.traits)) assert.ok(scoredTraits.includes(trait), `${rule.key} ${trait}`)
  }
  for (const trait of scoredTraits) {
    assert.ok(rules.rules.filter(rule => trait in rule.traits).length >= 2, `${trait} needs at least two rules`)
  }
  const named = [...rules.animals.flatMap(item => item.traits), ...rules.jobs.map(item => item.trait)]
  for (const trait of named) assert.ok(scoredTraits.includes(trait), trait)
})

test('a missing required measurement gives no score', () => {
  const { noseWidth, ...rest } = reference
  assert.equal(score(rest), null)
  const { symmetry, ...withoutBalance } = reference
  assert.ok(score(withoutBalance))
})

// Copied from ai-human-scanner. The link preview images exist only in that project, so that check is left out.
test('every kindness score has a grade', () => {
  assert.deepEqual(rules.grades.map(grade => grade.min), [...rules.grades.map(grade => grade.min)].sort((a, b) => b - a))
  assert.equal(rules.grades.at(-1).min, 0)
  for (let points = 0; points <= 100; points++) {
    assert.ok(rules.grades.find(grade => points >= grade.min), `grade for ${points}`)
  }
  for (const grade of rules.grades) assert.ok(grade.name && grade.emoji && /^#[0-9a-f]{6}$/.test(grade.color), grade.name)
  const kind = score({ ...reference, noseWidth: 27, lipThickness: 42, midFace: 44.4, browGap: 27, browLength: 195 })
  const unkind = score({ ...reference, noseWidth: 16, lipThickness: 16, midFace: 36.4, browGap: 15, browLength: 135 })
  assert.equal(score(reference).grade, rules.grades.find(grade => value(score(reference), '인성 점수') >= grade.min))
  assert.ok(kind.grade.min > unkind.grade.min)
})

test('the best fortune follows the features the text ties to it', () => {
  const pick = metrics => score({ ...reference, ...metrics })
  // Wealth has its own card, so even a face whose wealth features all stand out gets another fortune here.
  assert.notEqual(pick({ noseWidth: 26, mouthWidth: 42, jawWidth: 87 }).fortune.key, 'wealth')
  assert.notEqual(pick({ noseWidth: 26, mouthWidth: 42, jawWidth: 87, lipThickness: 33 }).fortune.key, 'wealth')
  assert.equal(pick({ upperFace: 22.5, foreheadWidth: 80, eyeLength: 21, browGap: 26, mouthTilt: 6 }).fortune.key, 'career')
  assert.equal(pick({ noseLength: 35.5, midFace: 44, philtrum: 9.4 }).fortune.key, 'lateLuck')
  assert.equal(pick({ lipThickness: 38, browLength: 193 }).fortune.key, 'people')
  const people = pick({ lipThickness: 38, browLength: 193 }).fortune
  assert.ok(people.name && people.title && people.reading && people.quote && people.url, 'a fortune comes with its passage')
  // Only the features that really stand out are named.
  const oneStrong = pick({ lipThickness: 38.5, browLength: 170 }).fortune
  assert.equal(oneStrong.key, 'people')
  assert.deepEqual(oneStrong.features, [rules.rules.find(rule => rule.key === 'lipThickness').title])
  assert.equal(pick({ lipThickness: 38, browLength: 193 }).fortune.features.length, 2)
})

test('"king" needs both the career and the power features, and an ordinary face is called balanced', () => {
  const career = { upperFace: 22.5, foreheadWidth: 80, eyeLength: 21, browGap: 26, mouthTilt: 6 }
  const power = { cheekWidth: 84, browTilt: -6 }
  assert.equal(score({ ...reference, ...career, ...power }).fortune.key, 'king')
  assert.equal(score({ ...reference, ...power }).fortune.key, 'power')
  assert.equal(score({ ...reference, ...career }).fortune.key, 'career')
  const ordinary = score(reference)
  assert.equal(ordinary.fortune.key, 'balance')
  assert.equal(ordinary.caution.key, 'none')
  assert.ok(ordinary.caution.reading)
})

test('the caution is the feature that leans furthest the way the text warns about', () => {
  const thin = score({ ...reference, lipThickness: 17, noseWidth: 20 })
  assert.equal(thin.caution.key, 'lipThickness')
  assert.equal(thin.caution.quote, '上下俱薄者，妄語')
  assert.equal(score({ ...reference, eyeTilt: 7, lipThickness: 26 }).caution.key, 'eyeTilt')
  // Thick lips are the favorable direction, so they are never the caution.
  assert.notEqual(score({ ...reference, lipThickness: 40 }).caution.key, 'lipThickness')
  for (const rule of rules.rules.filter(item => item.caution)) {
    assert.ok(rule[rule.caution.band].quote, `${rule.key} caution needs the passage for that side`)
    assert.ok(rule.caution.name && rule.caution.reading.length > 10, rule.key)
  }
  const known = new Set(rules.rules.map(rule => rule.key))
  for (const item of [...rules.fortunes.items, rules.fortunes.balanced]) for (const key of item.rules) assert.ok(known.has(key), `${item.key} ${key}`)
})

test('fortunes and cautions never predict death, illness or poverty', () => {
  const texts = [...rules.fortunes.items, rules.fortunes.balanced, rules.fortunes.king, rules.fortunes.noCaution].map(item => item.reading)
    .concat(rules.rules.filter(rule => rule.caution).map(rule => rule.caution.reading))
  for (const text of texts) assert.doesNotMatch(text, /단명|요절|죽|병에|가난|망한/, text)
})

test('the wealth reading is always present and says what the text says about each feature', () => {
  const pick = metrics => score({ ...reference, ...metrics }).wealth
  const ordinary = pick({})
  assert.equal(ordinary.parts.length, rules.wealth.parts.length)
  assert.ok(ordinary.parts.every(part => part.band === 'mid' && !part.quote))
  assert.equal(ordinary.coins, 3)
  assert.equal(ordinary.course, null)
  assert.equal(ordinary.intro.quote, '鼻乃財星')

  // Each feature is tied to its own passage, favorable or not, without softening.
  const full = pick({ noseWidth: 26.5, noseLength: 36, mouthWidth: 43, jawWidth: 88 })
  assert.deepEqual(full.parts.map(part => part.band), ['high', 'high', 'high', 'high'])
  assert.deepEqual(full.parts.map(part => part.quote), ['金甲櫃豐，富貴不窮', '聳直豐隆，一生財旺', '口闊而豐，食祿萬鍾', '頷骨闊者富，尖者窮'])
  assert.equal(full.coins, 5)
  assert.equal(full.favorable, 4)
  const thin = pick({ noseWidth: 16.5, noseLength: 26, mouthWidth: 29, jawWidth: 72 })
  assert.deepEqual(thin.parts.map(part => part.quote), ['準頭尖薄，孤貧削弱', '若還短促，未敢許榮昌', '口小而短者貧', '頷骨闊者富，尖者窮'])
  assert.match(thin.parts[2].text, /가난하다/)
  assert.equal(thin.coins, 1)
  assert.equal(thin.unfavorable, 4)
  assert.ok(pick({ noseWidth: 26.5 }).coins > ordinary.coins - 1 && pick({ noseWidth: 16.5 }).coins <= ordinary.coins)
})

test('forehead and jaw together give the course of wealth the text describes', () => {
  const course = metrics => score({ ...reference, ...metrics }).wealth.course
  assert.equal(course({ foreheadWidth: 81, jawWidth: 88 }).quote, '天高地厚，富貴滿足，蔭及子孫')
  assert.equal(course({ foreheadWidth: 81, jawWidth: 72 }).quote, '有天無地，先富後貧')
  assert.equal(course({ foreheadWidth: 65, jawWidth: 88 }).quote, '天薄地豐，始貧終富')
  assert.equal(course({ foreheadWidth: 65 }).quote, '額尖窄狹，一生貧寒')
  assert.equal(course({ foreheadWidth: 65, jawWidth: 72 }).quote, '額尖窄狹，一生貧寒')
  // A broad forehead with an ordinary jaw matches none of the passages.
  assert.equal(course({ foreheadWidth: 81 }), null)
  assert.equal(course({ jawWidth: 88 }), null)
})

test('the wealth data is complete', () => {
  const known = new Set(rules.rules.map(rule => rule.key))
  for (const part of rules.wealth.parts) {
    assert.ok(known.has(part.rule), part.rule)
    for (const band of ['high', 'mid', 'low']) assert.ok(part[band].text.length > 10, `${part.rule} ${band}`)
    for (const band of ['high', 'low']) assert.ok(part[band].quote && rules.source.volumes[part[band].volume] && part[band].section, `${part.rule} ${band}`)
  }
  assert.deepEqual(rules.wealth.levels.map(level => level.min), [...rules.wealth.levels.map(level => level.min)].sort((a, b) => b - a))
  assert.ok(known.has(rules.wealth.timing.heaven) && known.has(rules.wealth.timing.earth))
  for (const item of rules.wealth.timing.cases) assert.ok(item.quote && item.text && item.name, item.name)
})

test('the wealth summary leads with the feature that says the most', () => {
  const lead = metrics => score({ ...reference, ...metrics }).wealth.lead
  assert.equal(lead({}).text, rules.wealth.plain)
  assert.equal(lead({}).quote, undefined)
  assert.equal(lead({ mouthWidth: 29 }).quote, '口小而短者貧')
  // The stronger of two standout features wins.
  assert.equal(lead({ mouthWidth: 39, jawWidth: 88 }).quote, '頷骨闊者富，尖者窮')
})

test('each palace repeats what the text says about the feature it is read from', () => {
  const palace = (metrics, key) => score({ ...reference, ...metrics }).palaces.items.find(item => item.key === key)
  const ordinary = score(reference).palaces
  assert.equal(ordinary.items.length, rules.palaces.items.length)
  assert.equal(ordinary.excluded.length, rules.palaces.excluded.length)
  assert.equal(palace({ browGap: 27 }, 'life').quote, '要豐闊平正，兩眉舒展')
  assert.equal(palace({ browGap: 15 }, 'life').quote, '眉接交相成下賤')
  assert.equal(palace({}, 'life').quote, undefined)
  assert.equal(palace({ browLength: 200 }, 'siblings').quote, '眉毛過目，兄弟和睦')
  assert.equal(palace({ browLength: 130 }, 'siblings').quote, '短促不足，則有分離孤獨')
  assert.equal(palace({ foreheadWidth: 81 }, 'career').quote, '額為天，欲闊而圓，名曰有天者貴')
  assert.equal(palace({ foreheadWidth: 65 }, 'career').quote, '上尖者不利')
  assert.equal(palace({ jawWidth: 88 }, 'followers').quote, '頦圓豐滿，侍立成群')
  assert.equal(palace({ jawWidth: 72 }, 'followers').quote, '地閣尖斜，受恩深而反成怨恨')
  // The reference face has three even sections, which the text praises.
  assert.equal(palace({}, 'whole').quote, '三停俱等，永保平生顯達')
  assert.equal(palace({ upperFace: 23.5, midFace: 35.5, lowerFace: 46 }, 'whole').quote, '若還一處無均等，好惡中間有改更')
})

test('the fortune palace is read from forehead and jaw together, only where the text speaks', () => {
  const fortune = metrics => score({ ...reference, ...metrics }).palaces.items.find(item => item.key === 'fortune')
  assert.equal(fortune({ foreheadWidth: 81, jawWidth: 88 }).quote, '天地相朝，德行須全五福')
  assert.equal(fortune({ foreheadWidth: 65, jawWidth: 88 }).quote, '頦圓額窄，須知苦在初年')
  assert.equal(fortune({ foreheadWidth: 81, jawWidth: 72 }).quote, '額闊頤尖，迍否還從晚景')
  for (const metrics of [{}, { foreheadWidth: 81 }, { jawWidth: 72 }, { foreheadWidth: 65, jawWidth: 72 }]) {
    const item = fortune(metrics)
    assert.equal(item.quote, undefined)
    assert.equal(item.band, 'mid')
  }
})

test('the palace data is complete and leaves out illness', () => {
  const known = new Set(rules.rules.map(rule => rule.key))
  for (const item of rules.palaces.items) {
    assert.ok(item.name && item.place && item.role && item.mid.text.length > 10, item.key)
    if (item.pair) {
      assert.ok(known.has(item.pair.heaven) && known.has(item.pair.earth), item.key)
      for (const option of item.cases) assert.ok(option.quote && option.text && option.label && rules.source.volumes[option.volume], item.key)
    } else {
      assert.ok(known.has(item.rule), item.key)
      for (const band of ['high', 'low']) assert.ok(item[band].quote && item[band].text.length > 10 && rules.source.volumes[item[band].volume], `${item.key} ${band}`)
    }
  }
  assert.ok(!rules.palaces.items.some(item => /疾厄|질액/.test(item.name)))
  assert.ok(rules.palaces.excluded.some(item => /질액궁/.test(item.name)))
})
