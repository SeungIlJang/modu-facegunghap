import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

// The same approach as ai-human-scanner. On GitHub Pages (built by the workflow) the app lives under /<repo>/.
const [owner, repo] = (process.env.GITHUB_REPOSITORY || '').split('/')
const base = repo ? `/${repo}/` : '/'
// The public address of the web app. Shared links must point to it even when the app runs from somewhere else,
// such as inside a store app (https://localhost). Set SITE_URL when the site moves, for example to a custom domain.
const { homepage, playStore, appStore, ads, liveUpdate } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))
const siteUrl = (process.env.SITE_URL || (repo ? `https://${owner.toLowerCase()}.github.io/${repo}/` : homepage)).replace(/\/?$/, '/')

// Shared links lead to a store only once that listing is public; until then `live` stays false in package.json.
const live = (name, setting) => process.env[name] ? process.env[name] === '1' : setting.live
const stores = {
  android: live('PLAY_STORE_LIVE', playStore) ? { label: 'Google Play에서 앱 받기', url: `https://play.google.com/store/apps/details?id=${playStore.package}` } : null,
  ios: live('APP_STORE_LIVE', appStore) && appStore.id ? { label: 'App Store에서 앱 받기', url: `https://apps.apple.com/app/id${appStore.id}` } : null
}

// One small page per grade gives a shared link its own preview title, then opens the app at #/shared/<code>.
// Only the code's own alphabet is accepted, so nothing else from the address reaches the app's URL.
const sharePage = (grade, description) => `<!doctype html>
<html lang="ko">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <title>우리 관상궁합은 ${grade.name}! · 모두의 관상궁합</title>
  <meta property="og:type" content="website"/>
  <meta property="og:site_name" content="모두의 관상궁합"/>
  <meta property="og:title" content="우리 관상궁합은 「${grade.name}」! 너희는?"/>
  <meta property="og:description" content="${description} 얼굴 두 장이면 궁합이 나와요."/>
  <meta property="og:url" content="${siteUrl}s/${grade.level}.html"/>
  <link rel="canonical" href="${siteUrl}"/>
  <script>
    var shared = (location.search.match(/[?&]d=([A-Za-z0-9_-]{4,40})(?:&|$)/) || [])[1]
    location.replace(shared ? '../#/shared/' + shared : '../')
  </script>
</head>
<body><p><a href="../">모두의 관상궁합 열기</a></p></body>
</html>
`

// The service worker's cache names carry digests, so the app cache changes with every build and the model/WASM
// cache only when those files change.
function sitePlugin() {
  let outDir
  const digest = files => {
    const hash = createHash('sha256')
    for (const file of files) hash.update(readFileSync(file))
    return hash.digest('hex').slice(0, 12)
  }
  return {
    name: 'site-url-and-sw-version',
    configResolved(config) { outDir = resolve(config.root, config.build.outDir) },
    transformIndexHtml: html => html.replaceAll('__SITE_URL__', siteUrl),
    closeBundle() {
      const { grades } = JSON.parse(readFileSync(resolve('src/data/compatibility-rules.json'), 'utf8'))
      const texts = JSON.parse(readFileSync(resolve('src/data/compatibility-texts.json'), 'utf8'))
      mkdirSync(join(outDir, 's'), { recursive: true })
      for (const grade of grades) writeFileSync(join(outDir, 's', `${grade.level}.html`), sharePage(grade, texts.grades[grade.level]))

      // The bundle's own identity for over-the-air updates: a digest of everything the store app ships.
      // The same source gives the same version, so a freshly installed app does not re-download itself.
      const shipped = readdirSync(outDir, { recursive: true, withFileTypes: true })
        .filter(entry => entry.isFile())
        .map(entry => relative(outDir, join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
        .filter(path => !/^(s|ota)\//.test(path) && path !== 'ota-version.json' && path !== 'sw.js')
        .sort()
      const bundleHash = createHash('sha256')
      for (const path of shipped) bundleHash.update(path).update(readFileSync(join(outDir, path)))
      writeFileSync(join(outDir, 'ota-version.json'), JSON.stringify({ version: bundleHash.digest('hex').slice(0, 16), nativeApi: liveUpdate.nativeApi, built: new Date().toISOString() }) + '\n')

      const assets = readdirSync(join(outDir, 'assets')).sort().map(name => join(outDir, 'assets', name))
      const buildId = digest([join(outDir, 'index.html'), ...assets])
      const runtimeId = digest(['models', 'wasm'].flatMap(dir => readdirSync(join(outDir, dir)).sort().map(name => join(outDir, dir, name))))
      const path = join(outDir, 'sw.js')
      writeFileSync(path, readFileSync(path, 'utf8').replace('__BUILD_ID__', buildId).replace('__RUNTIME_ID__', runtimeId))
    }
  }
}

// The dev server also answers a temporary HTTPS tunnel, so the camera can be tried on a phone (README).
export default defineConfig({
  base,
  define: { __SITE_URL__: JSON.stringify(siteUrl), __STORES__: JSON.stringify(stores), __ADS__: JSON.stringify(ads) },
  plugins: [vue(), sitePlugin()],
  server: { allowedHosts: ['.trycloudflare.com'] }
})
