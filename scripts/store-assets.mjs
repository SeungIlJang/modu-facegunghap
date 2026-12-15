// Makes the Play Store graphics in store/android/: the 512px icon, the 1024x500 feature graphic and 1080x1920 phone
// screenshots. Needs the dev server running (npm run dev, port 5192) and Microsoft Edge or Chrome on this PC.
// Usage: node scripts/store-assets.mjs
// The screenshots use the app's own drawn faces, never photos of people, and a result from the real rules: two
// made-up sets of measurements go through buildPerson and computeCompatibility, the same as a photo would.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'

const SITE = process.env.SITE ?? 'http://localhost:5192/'
const OUT = new URL('../store/android/', import.meta.url)
const file = name => new URL(name, OUT).pathname.replace(/^\/([A-Z]:)/, '$1')
mkdirSync(OUT, { recursive: true })

// 1. Icon: the store icon is the same full-square mark as the app icon (Play cuts its own corners).
await sharp(new URL('../assets/icon-only.png', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')).resize(512, 512).png().toFile(file('icon-512.png'))

// 2. A headless browser driven over the DevTools protocol.
const browsers = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe']
const exe = browsers.find(existsSync)
if (!exe) throw new Error('Edge or Chrome not found')
const port = 9333
const proc = spawn(exe, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'store-assets-'))}`, '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' })
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
let target
for (let i = 0; i < 50 && !target; i++) {
  await wait(200)
  target = await fetch(`http://127.0.0.1:${port}/json`).then(r => r.json()).then(list => list.find(t => t.type === 'page')).catch(() => null)
}
const ws = new WebSocket(target.webSocketDebuggerUrl)
await new Promise(resolve => ws.addEventListener('open', resolve, { once: true }))
let seq = 0
const pending = new Map()
ws.addEventListener('message', event => {
  const message = JSON.parse(event.data)
  if (message.id && pending.has(message.id)) { pending.get(message.id)(message); pending.delete(message.id) }
})
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++seq
  pending.set(id, message => message.error ? reject(new Error(`${method}: ${message.error.message}`)) : resolve(message.result))
  ws.send(JSON.stringify({ id, method, params }))
})
const run = async expression => {
  const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text)
  return result.value
}
const shoot = async (name, width, height, scale) => {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: scale > 1 })
  await wait(700)
  const { data } = await send('Page.captureScreenshot', { format: 'png' })
  writeFileSync(file(name), Buffer.from(data, 'base64'))
  console.log(name)
}

try {
  await send('Page.enable')
  await send('Emulation.setDeviceMetricsOverride', { width: 360, height: 640, deviceScaleFactor: 3, mobile: true })
  await send('Page.navigate', { url: SITE })
  await wait(2500)
  // Light theme, no motion, so every capture is the finished frame.
  await run(`localStorage.setItem('fg-theme','light'); localStorage.setItem('fg-motion','reduce'); location.reload()`).catch(() => {})
  await wait(2500)

  await shoot('phone-1-home.png', 360, 640, 3)

  // Two made-up people through the real rules. Pick a pair whose love result lands in the top grade with both a
  // best point and a caution, so the result screen shows every part.
  const picked = await run(`(async () => {
    const [{ buildPerson }, { computeCompatibility }, rules, { session }] = await Promise.all([
      import('/src/services/faceValues.js'), import('/src/services/compatibilityResult.js'),
      import('/src/data/physiognomy-rules.json'), import('/src/stores/session.js')])
    const ref = Object.fromEntries(rules.default.rules.flatMap(r => r.sections ? r.sections.map(k => [k, r.sectionScales[k][0]]) : [[r.metric, r.center]]))
    const span = k => rules.default.rules.find(r => r.metric === k)?.span ?? rules.default.rules.find(r => r.sections?.includes(k)).sectionScales[k][1]
    const rnd = seed => { let s = seed >>> 0 || 1; return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648 }
    const metrics = next => Object.fromEntries(Object.entries(ref).map(([k, v]) => [k, Math.round((v + (next() * 2 - 1) * span(k)) * 10) / 10]))
    for (let seed = 1; seed < 400; seed++) {
      const next = rnd(seed)
      const a = buildPerson({ id: 'a', photoId: 'a', portrait: '/art/face-a.svg', metrics: metrics(next) })
      const b = buildPerson({ id: 'b', photoId: 'b', portrait: '/art/face-b.svg', metrics: metrics(next) })
      if (!a || !b) continue
      const result = computeCompatibility(a, b, 'love')
      if (result.score >= 84 && result.score <= 92 && result.best && result.caution && result.locked.length >= 3) {
        session.people.a = a; session.people.b = b
        session.names.a = '하늘'; session.names.b = '바다'
        session.consent = true; session.category = 'love'
        return { seed, score: result.score, grade: result.grade }
      }
    }
    return null
  })()`)
  if (!picked) throw new Error('no pair found')
  console.log('pair', JSON.stringify(picked))

  await run(`location.hash = '#/prepare'`)
  await shoot('phone-2-prepare.png', 360, 640, 3)

  // The real result for the pair, as the analysing screen would leave it.
  await run(`(async () => {
    const [{ getCompatibility }, { session }] = await Promise.all([import('/src/services/compatibility.js'), import('/src/stores/session.js')])
    session.result = await getCompatibility(session.people.a, session.people.b, session.category)
    location.hash = '#/result'
  })()`)
  await shoot('phone-3-result.png', 360, 640, 3)

  await run(`location.hash = '#/detail'; window.scrollTo(0, 0)`)
  await wait(500)
  await run(`(() => { const h = [...document.querySelectorAll('h2')].find(x => x.textContent.includes('부위 비교')); window.scrollTo(0, h.getBoundingClientRect().top + scrollY - 12) })()`)
  await shoot('phone-4-detail.png', 360, 640, 3)

  await run(`location.hash = '#/share-card'; window.scrollTo(0, 0)`)
  await shoot('phone-5-share.png', 360, 640, 3)

  // 3. Feature graphic: the app icon and name on the brand colour, in the app's own fonts.
  const icon = readFileSync(new URL('../resources/icon.svg', import.meta.url), 'utf8').replace('fill="#165665"', 'fill="#0E434F"')
  await run(`(() => {
    document.head.innerHTML = '<style>@font-face{font-family:A;src:url(/fonts/NotoSansKR-VF.subset.woff2);font-weight:100 900}html,body{margin:0}body{width:1024px;height:500px;display:flex;align-items:center;gap:56px;padding:0 84px;box-sizing:border-box;background:#165665;color:#FFF9F0;font-family:A,sans-serif}svg{width:300px;height:300px;flex:none}h1{font-size:76px;margin:0 0 16px;letter-spacing:-.04em;font-weight:900}p{font-size:32px;margin:0;color:#CFE8E6;font-weight:700;font-family:Malgun Gothic,sans-serif}</style>'
    document.body.innerHTML = '${icon.trim()}<div><h1>모두의 관상궁합</h1><p>두 사람의 얼굴로 보는<br>재미있는 궁합 놀이</p></div>'
  })()`)
  await wait(800)
  await shoot('feature-graphic.png', 1024, 500, 1)
} finally {
  ws.close()
  proc.kill()
}
