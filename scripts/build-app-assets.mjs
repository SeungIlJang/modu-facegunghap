// Makes the source images that @capacitor/assets turns into the Android and iOS icons and splash screens.
// Usage: node scripts/build-app-assets.mjs   then   npx capacitor-assets generate (README).
// The drawing is the app mark from scripts/build-art.py (resources/icon.svg), made here without any text, so it renders
// the same everywhere. The store icons are full squares: iOS and Android cut their own corners.
import { mkdirSync, readFileSync } from 'node:fs'
import sharp from 'sharp'

const mark = readFileSync(new URL('../resources/icon.svg', import.meta.url), 'utf8')
const inner = mark.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')
// The faces without the mark's rounded background.
const faces = inner.replace(/<rect [^>]*\/>/, '')
const BRAND = '#165665', LIGHT = '#F2F5F3', DARK = '#13252B'
const svg = (size, body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${body}</svg>`)
const out = new URL('../assets/', import.meta.url)
mkdirSync(out, { recursive: true })
const write = (name, size, body) => sharp(svg(size, body)).png().toFile(new URL(name, out).pathname.replace(/^\/([A-Z]:)/, '$1'))

await Promise.all([
  // iOS and the legacy Android icon: the whole mark on a full square.
  write('icon-only.png', 1024, `<rect width="1024" height="1024" fill="${BRAND}"/>${faces}`),
  // Android adaptive icon: the faces kept inside the middle 66% that every launcher mask shows.
  write('icon-foreground.png', 1024, `<g transform="translate(512 512) scale(.8) translate(-512 -512)">${faces}</g>`),
  write('icon-background.png', 1024, `<rect width="1024" height="1024" fill="${BRAND}"/>`),
  // Splash screens: the rounded mark in the middle of the app's light and dark backgrounds.
  write('splash.png', 2732, `<rect width="2732" height="2732" fill="${LIGHT}"/><g transform="translate(1094 1094) scale(.53)">${inner}</g>`),
  write('splash-dark.png', 2732, `<rect width="2732" height="2732" fill="${DARK}"/><g transform="translate(1094 1094) scale(.53)">${inner}</g>`)
])
// iPhone home-screen icon for the website (Safari does not take WebP there).
mkdirSync(new URL('../public/icons/', import.meta.url), { recursive: true })
await sharp(svg(1024, `<rect width="1024" height="1024" fill="${BRAND}"/>${faces}`)).resize(180, 180).png().toFile(new URL('../public/icons/apple-touch-icon.png', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'))
console.log('assets/: icon-only, icon-foreground, icon-background, splash, splash-dark; public/icons/apple-touch-icon.png')
