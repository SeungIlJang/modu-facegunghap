// Sets the compatibility constants from made-up faces and reports how the rules behave (COMPATIBILITY_RULES.md 7).
//   node scripts/distribution.mjs            report only (docs/DISTRIBUTION.md)
//   node scripts/distribution.mjs --apply    also write the constants into src/data/compatibility-rules.json
// The faces are random: every measurement is drawn independently around ai-human-scanner's reference point.
// Real faces are not like that (measurements are correlated and their spread is unknown), so the constants
// must be checked again with real photos.
import { readFileSync, writeFileSync } from 'node:fs'
import { buildPerson } from '../src/services/faceValues.js'
import { scorePair, pickPoints, spreadValues, ruleScore, gradeFor } from '../src/services/compatibilityEngine.js'

const root = new URL('../', import.meta.url)
const rulesPath = new URL('src/data/compatibility-rules.json', root)
const faceData = JSON.parse(readFileSync(new URL('src/data/physiognomy-rules.json', root), 'utf8'))
const original = JSON.parse(readFileSync(rulesPath, 'utf8'))
const apply = process.argv.includes('--apply')
const PEOPLE = 6000, PAIRS = 6000, SEED = 20261214

// ---- random faces -------------------------------------------------------------------------------------------
function random(seed) {
  let state = seed >>> 0
  const next = () => { state = (state + 0x6D2B79F5) >>> 0; let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  const normal = () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next())
  return { next, normal }
}
// The precision ai-human-scanner measures with: whole percent or degree, or tenths.
const tenths = new Set(['eyeLength', 'lipThickness', 'philtrum', 'upperFace', 'midFace', 'lowerFace'])
const round = (key, value) => tenths.has(key) ? Math.round(value * 10) / 10 : Math.round(value)
const scales = {}
for (const rule of faceData.rules) {
  if (rule.sections) for (const key of rule.sections) scales[key] ??= rule.sectionScales[key]
  else scales[rule.metric] = [rule.center, rule.span]
}
// shape 'normal': N(reference, (spread × span)²). shape 'uniform': reference ± spread × span.
function makeMetrics(rng, { shape = 'normal', spread = .5 } = {}) {
  const draw = key => { const [center, span] = scales[key]; return center + span * spread * (shape === 'normal' ? rng.normal() : rng.next() * 2 - 1) }
  const metrics = {}
  for (const key of Object.keys(scales)) if (key !== 'lowerFace') metrics[key] = draw(key)
  // The three sections are shares of the face height and add up to 100.
  metrics.symmetry = Math.min(100, metrics.symmetry)
  for (const key of Object.keys(metrics)) metrics[key] = round(key, metrics[key])
  return fixThirds(metrics)
}
// The same face measured again: noise of (share × span) on every measurement, rounded as before.
function jitter(rng, metrics, share) {
  const moved = Object.fromEntries(Object.entries(metrics).map(([key, value]) =>
    [key, key === 'lowerFace' ? value : round(key, Math.min(key === 'symmetry' ? 100 : Infinity, value + rng.normal() * share * scales[key][1]))]))
  return fixThirds(moved)
}
function fixThirds(metrics) { metrics.lowerFace = Math.round((100 - metrics.upperFace - metrics.midFace) * 10) / 10; return metrics }
const person = (metrics, id) => buildPerson({ id, photoId: id, portrait: '', metrics }, faceData)

// ---- statistics ---------------------------------------------------------------------------------------------
const quantile = (values, q) => { const sorted = [...values].sort((a, b) => a - b); const at = (sorted.length - 1) * q; const lo = Math.floor(at); return sorted[lo] + (sorted[Math.min(lo + 1, sorted.length - 1)] - sorted[lo]) * (at - lo) }
const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length
const sd = values => { const m = mean(values); return Math.sqrt(mean(values.map(value => (value - m) ** 2))) }
const pct = (count, total) => `${(100 * count / total).toFixed(1)}%`
const r2 = value => Math.round(value * 100) / 100, r3 = value => Math.round(value * 1000) / 1000

// ---- people and pairs ---------------------------------------------------------------------------------------
const rng = random(SEED)
const people = Array.from({ length: PEOPLE }, (_, i) => person(makeMetrics(rng), `p${i}`))
const pairs = Array.from({ length: PAIRS }, () => {
  const i = Math.floor(rng.next() * PEOPLE); let j = Math.floor(rng.next() * (PEOPLE - 1)); if (j >= i) j++
  return [people[i], people[j]]
})
const data = structuredClone(original)
const categories = data.categories.map(item => item.key)
const valueKeys = [...data.traits, ...data.fortunes].map(item => item.key)
const raw = (p, key) => p.values.traits[key] ?? p.values.fortunes[key]

// 1. Spread: the 95th percentile of |n| for each trait and fortune.
for (const key of valueKeys) data.constants.spread[key] = r2(quantile(people.map(p => Math.abs(raw(p, key))), .95))
const spreadOf = new Map()
const v = p => { if (!spreadOf.has(p)) spreadOf.set(p, spreadValues(p, data)); return spreadOf.get(p) }

// 2. Width of "alike": the median difference over the alike rules, so that they are good about half the time.
const similarRules = data.rules.filter(rule => rule.kind === 'similar')
data.constants.similarWidth = r2(quantile(pairs.flatMap(([a, b]) => similarRules.map(rule => Math.abs(v(a)[rule.inputs[0]] - v(b)[rule.inputs[0]]))), .5))
// 3. Neutral point of "either one high": the median of the higher value, for the same reason.
const eitherRules = data.rules.filter(rule => rule.kind === 'eitherHigh')
data.constants.eitherHighOffset = r2(quantile(pairs.flatMap(([a, b]) => eitherRules.map(rule => Math.max(v(a)[rule.inputs[0]], v(b)[rule.inputs[0]]))), .5))

{
  // 3a. Neutral point of "both": the median of the lower value is moved to zero.
  const bothRules = data.rules.filter(rule => rule.kind === 'both')
  data.constants.bothOffset = r2(-quantile(pairs.flatMap(([a, b]) => bothRules.map(rule => Math.min(v(a)[rule.inputs[0]], v(b)[rule.inputs[0]]))), .5))
  // 3b. Size of each rule: the 95th percentile of |s|, so that every rule reaches about the same size when it fires.
  data.constants.ruleScale = {}
  for (const rule of data.rules) {
    const size = quantile(pairs.map(([a, b]) => Math.abs(ruleScore(rule, v(a), v(b), data)?.s ?? 0)), .95)
    data.constants.ruleScale[rule.id] = r2(Math.max(size, .05))
  }
}

// 4. Centre and scale of T for each category.
for (const category of categories) {
  const T = pairs.map(([a, b]) => scorePair(a, b, category, data).T)
  data.constants.tCenter[category] = r3(quantile(T, .5))
  data.constants.tScale[category] = r3(quantile(T.map(t => Math.abs(t - data.constants.tCenter[category])), .95))
}

// 5. Grade boundaries: about 10 / 25 / 35 / 20 / 10 % from the top, over all categories together.
let pairScores = pairs.flatMap(([a, b]) => categories.map(category => scorePair(a, b, category, data)))
const allScores = pairScores.map(pair => pair.score)
const shareAtLeast = min => allScores.filter(score => score >= min).length / allScores.length
const boundary = target => { let best = 20; for (let min = 21; min <= 100; min++) if (Math.abs(shareAtLeast(min) - target) < Math.abs(shareAtLeast(best) - target)) best = min; return best }
const cuts = [.10, .35, .70, .90].map(boundary)
data.grades.forEach((grade, i) => { grade.min = i < 4 ? cuts[i] : 20 })

// 6. Threshold for the best point and the point to watch: about one pair in ten gets neither.
const extremes = pairScores.map(pair => ({ top: Math.max(...pair.rules.map(item => item.contribution)), low: Math.min(...pair.rules.map(item => item.contribution)) }))
data.constants.minContribution = r3((quantile(extremes.map(e => e.top), .10) + quantile(extremes.map(e => -e.low), .10)) / 2)

// ---- report -------------------------------------------------------------------------------------------------
pairScores = pairs.flatMap(([a, b]) => categories.map(category => ({ category, ...scorePair(a, b, category, data) })))
const lines = []
const out = text => lines.push(text)
const table = (head, rows) => { out(`| ${head.join(' | ')} |`); out(`|${head.map(() => '---').join('|')}|`); for (const row of rows) out(`| ${row.join(' | ')} |`); out('') }
const labelOf = Object.fromEntries(data.categories.map(item => [item.key, item.label]))

out('# 궁합 점수 분포 확인')
out('')
out(`\`node scripts/distribution.mjs\`의 결과다. 임의의 얼굴 ${PEOPLE}명, 쌍 ${PAIRS}개 × 분야 4개(seed ${SEED}).`)
out('')
out('**이 얼굴들은 실제 얼굴이 아니다.** 측정값 하나하나를 인성측정의 기준점 둘레에서 서로 독립으로 뽑았다(정규분포, 표준편차 = 범위의 0.5배, 인성측정과 같은 자릿수로 반올림, 상·중·하 비율은 합이 100). 실제 얼굴은 측정값끼리 함께 움직이고 퍼진 정도도 다르다. 그래서 여기서 정한 상수는 시작점이며, 실제 사진 여러 쌍으로 다시 확인해야 한다(아래 "다른 분포로 바꿔 보기"가 이 가정에 얼마나 기대는지 보여준다).')
out('')
out('## 정한 상수')
out('')
// Cells may not contain a bare "|".
const cell = text => String(text).replaceAll('|', '\\|')
table(['상수', '정하는 법', '값'], [
  ['펼침 상수(성향·운마다)', '|n|의 95번째 백분위수', valueKeys.map(key => `${key} ${data.constants.spread[key]}`).join(', ')],
  ['닮음 폭', '닮음 규칙 |a−b|의 중앙값', data.constants.similarWidth],
  ['한쪽 기준', '한쪽 주의 규칙 max(a,b)의 중앙값', data.constants.eitherHighOffset],
  ['T중심', 'T의 중앙값', categories.map(c => `${labelOf[c]} ${data.constants.tCenter[c]}`).join(', ')],
  ['T기준', '|T − T중심|의 95번째 백분위수', categories.map(c => `${labelOf[c]} ${data.constants.tScale[c]}`).join(', ')],
  ['등급 경계', '점수 위에서 10/35/70/90%', cuts.join(' / ')],
  ['기여도 기준', '최대·최소 기여도 크기의 10번째 백분위수 평균', data.constants.minContribution],
  ['목록 기준 |s|', '그대로 둠(아래 목록 길이 참고)', data.constants.minListStrength],
  ['둘 다 있어야 중립점', 'min(a,b) 중앙값의 반대 부호', data.constants.bothOffset],
  ['규칙 크기', '규칙마다 |s|의 95번째 백분위수', Object.entries(data.constants.ruleScale).map(([id, x]) => `${id} ${x}`).join(', ')]
].map(row => row.map(cell)))

out('## 점수와 등급')
out('')
table(['분야', '평균', '표준편차', '5%', '중앙값', '95%', '최저', '최고', ...data.grades.map(g => `${g.level}단계(${g.min}~)`)],
  categories.map(c => {
    const s = pairScores.filter(p => p.category === c).map(p => p.score)
    return [labelOf[c], mean(s).toFixed(1), sd(s).toFixed(1), quantile(s, .05), quantile(s, .5), quantile(s, .95), Math.min(...s), Math.max(...s),
      ...data.grades.map(g => pct(s.filter(x => gradeFor(x, data) === g).length, s.length))]
  }))
const clipped = pairScores.filter(p => p.score === 100 || p.score === 20).length
out(`점수가 양 끝(20 또는 100)에 붙은 쌍: ${pct(clipped, pairScores.length)}. T기준을 95번째 백분위수로 잡았기 때문에 위아래로 약 2.5%씩 끝에 닿는다.`)
out('')

out('## 규칙이 켜지는 정도')
out('')
out(`s는 분야와 상관없이 같으므로 쌍 ${PAIRS}개로 센다. "좋은 쪽"은 s ≥ ${data.constants.minListStrength}, "조심 쪽"은 s ≤ −${data.constants.minListStrength}(목록에 오르는 기준). 둘 다 5% 미만이면 "거의 안 켜짐", 한쪽이 90% 이상이면 "거의 늘 켜짐".`)
out('')
const ruleRows = data.rules.map(rule => {
  const s = pairs.map(([a, b]) => ruleScore(rule, v(a), v(b), data)?.s).filter(Number.isFinite)
  const good = s.filter(x => x >= data.constants.minListStrength).length / s.length, bad = s.filter(x => x <= -data.constants.minListStrength).length / s.length
  const flag = good < .05 && bad < .05 ? '거의 안 켜짐' : good > .9 || bad > .9 ? '거의 늘 켜짐' : ''
  return { rule, good, bad, mean: mean(s), flag }
})
table(['규칙', '이름', '종류', '좋은 쪽', '조심 쪽', '평균 s', '표시'], ruleRows.map(r => [r.rule.id, r.rule.name, data.kinds.find(k => k.key === r.rule.kind).label, pct(r.good, 1), pct(r.bad, 1), r.mean.toFixed(2), r.flag]))

out('## 가장 잘 맞는 점과 조심할 점으로 뽑히는 규칙')
out('')
out('분야마다 쌍 6000개 중 몇 %에서 그 규칙이 뽑혔는지. "없음"은 두루 무난한 사이 / 방심. 0인 칸은 그 분야에서 쓰지 않는 규칙이거나 뽑힌 적 없음.')
out('')
const picks = Object.fromEntries(categories.map(c => [c, { best: {}, caution: {} }]))
for (const p of pairScores) {
  const { best, caution } = pickPoints(p.rules, data)
  const key = item => item ? item.rule.id : 'none'
  picks[p.category].best[key(best)] = (picks[p.category].best[key(best)] ?? 0) + 1
  picks[p.category].caution[key(caution)] = (picks[p.category].caution[key(caution)] ?? 0) + 1
}
for (const side of ['best', 'caution']) {
  out(`### ${side === 'best' ? '가장 잘 맞는 점' : '서로 조심할 점'}`)
  out('')
  const ids = [...data.rules.map(rule => rule.id), 'none'].filter(id => categories.some(c => picks[c][side][id]))
  table(['규칙', ...categories.map(c => labelOf[c])], ids.map(id => [id === 'none' ? '없음' : `${id} ${data.rules.find(r => r.id === id).name}`, ...categories.map(c => picks[c][side][id] ? pct(picks[c][side][id], PAIRS) : '0')]))
  const tops = categories.map(c => { const counts = Object.entries(picks[c][side]).filter(([id]) => id !== 'none').map(([, n]) => n).sort((a, b) => b - a); return `${labelOf[c]} ${pct(counts.slice(0, 3).reduce((s, n) => s + n, 0), PAIRS)}(${Object.keys(picks[c][side]).filter(id => id !== 'none').length}개 규칙)` })
  out(`상위 3개 규칙이 차지하는 몫: ${tops.join(', ')}`)
  out('')
}

out('## 목록 길이와 상세 풀이 수')
out('')
const listLengths = Object.fromEntries(categories.map(c => [c, []])), lockedCounts = Object.fromEntries(categories.map(c => [c, []]))
for (const p of pairScores) {
  const listed = new Set(p.rules.filter(item => Math.abs(item.result.s) >= data.constants.minListStrength && data.traits.some(t => t.key === item.rule.inputs[0])).map(item => item.rule.inputs[0]))
  listLengths[p.category].push(listed.size)
  const { best, caution } = pickPoints(p.rules, data)
  lockedCounts[p.category].push(Math.min(data.constants.lockedMax, p.rules.filter(item => item !== best && item !== caution && Math.abs(item.contribution) >= data.constants.minContribution).length))
}
table(['분야', '성향 목록 평균(최대 15)', '상세 풀이 평균(최대 4)', '상세 풀이 0개'], categories.map(c => [labelOf[c], mean(listLengths[c]).toFixed(1), mean(lockedCounts[c]).toFixed(1), pct(lockedCounts[c].filter(n => n === 0).length, PAIRS)]))

out('## 측정값이 조금 흔들릴 때')
out('')
out('같은 두 사람을 다시 잰 것처럼, 두 사람의 측정값 하나하나에 정규 잡음(표준편차 = 범위 × 비율)을 더하고 다시 반올림했다. 실제 재촬영의 흔들림 크기는 기기에서 확인해야 한다.')
out('')
const jrng = random(SEED + 1)
const sample = pairs.slice(0, 1500)
const jitterRows = []
for (const share of [.05, .1, .2]) {
  const dScore = [], gradeChange = [], bestChange = [], cautionChange = []
  for (const [a, b] of sample) {
    const a2 = person(jitter(jrng, a.values.metrics, share), a.id + 'j')
    const b2 = person(jitter(jrng, b.values.metrics, share), b.id + 'j')
    for (const c of categories) {
      const one = scorePair(a, b, c, data), two = scorePair(a2, b2, c, data)
      const p1 = pickPoints(one.rules, data), p2 = pickPoints(two.rules, data)
      dScore.push(Math.abs(one.score - two.score))
      gradeChange.push(one.grade !== two.grade)
      bestChange.push((p1.best?.rule.id ?? 'none') !== (p2.best?.rule.id ?? 'none'))
      cautionChange.push((p1.caution?.rule.id ?? 'none') !== (p2.caution?.rule.id ?? 'none'))
    }
  }
  const share_ = x => pct(x.filter(Boolean).length, x.length)
  jitterRows.push([`범위 × ${share}`, mean(dScore).toFixed(1), quantile(dScore, .9), Math.max(...dScore), share_(gradeChange), share_(bestChange), share_(cautionChange)])
}
table(['흔들림', '점수 차 평균', '점수 차 90%', '점수 차 최대', '등급이 바뀜', '잘 맞는 점이 바뀜', '조심할 점이 바뀜'], jitterRows)
out('참고로 인성측정의 측정값은 대부분 1%p·1° 단위로 반올림된다. 눈썹 사이(범위 6)는 1%p만 달라도 위치가 0.17 움직인다.')
out('')

out('## 다른 분포로 바꿔 보기')
out('')
out('위에서 정한 상수를 그대로 두고 얼굴을 만드는 방식만 바꿨을 때. 결과가 많이 달라지면 상수가 가정한 분포에 크게 기댄다는 뜻이다.')
out('')
const altRows = []
for (const [name, options] of [['정규, 표준편차 0.35배(얼굴이 더 고름)', { spread: .35 }], ['정규, 표준편차 0.7배(더 들쭉날쭉)', { spread: .7 }], ['균등, ±1.2배', { shape: 'uniform', spread: 1.2 }]]) {
  const arng = random(SEED + 2)
  const altPeople = Array.from({ length: 2000 }, (_, i) => person(makeMetrics(arng, options), `q${i}`))
  const scores = []
  for (let i = 0; i < 2000; i += 2) for (const c of categories) scores.push(scorePair(altPeople[i], altPeople[i + 1], c, data).score)
  altRows.push([name, mean(scores).toFixed(1), sd(scores).toFixed(1), ...data.grades.map(g => pct(scores.filter(x => gradeFor(x, data) === g).length, scores.length))])
}
table(['얼굴 분포', '평균', '표준편차', ...data.grades.map(g => `${g.level}단계`)], altRows)

writeFileSync(new URL('docs/DISTRIBUTION.md', root), lines.join('\n'))
if (apply) {
  writeFileSync(rulesPath, JSON.stringify({ ...data, constants: { ...data.constants, _note: `scripts/distribution.mjs로 정함. 근거는 docs/DISTRIBUTION.md` } }, null, 1) + '\n')
  console.log('constants written to src/data/compatibility-rules.json')
}
console.log(JSON.stringify({ spread: data.constants.spread, similarWidth: data.constants.similarWidth, eitherHighOffset: data.constants.eitherHighOffset, tCenter: data.constants.tCenter, tScale: data.constants.tScale, cuts, minContribution: data.constants.minContribution }))
