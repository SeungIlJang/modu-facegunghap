// Sending a result, the way ai-human-scanner does it: the store app uses the native share sheet (Android's WebView
// has no navigator.share), the website the browser's, with copying or downloading as the fallback.
// What is sent: a short text, the public link (shareCode.js: five values, no face) and, for the image, the card.
import { isStoreApp } from '../utils/platform.js'
import { chooseShareMethod, isShareCancel } from '../utils/shareMethod.js'
import { shareUrl } from './shareCode.js'

const inStoreApp = isStoreApp(window)
// Shared links always use the public web address, not wherever this copy of the app is running.
const site = __SITE_URL__
const shareNative = async details => (await import('./nativeShare.js')).shareNative(details)

export const resultUrl = result => shareUrl(site, result)
export function shareText(result) {
  return [`우리 둘 ${result.categoryLabel} 궁합 ${result.score}점, 「${result.grade}」래!`, `가장 잘 맞는 점은 '${result.best.title}' ㅋㅋ`, '너희 둘은 몇 점일까? 얼굴 두 장이면 돼 👇'].join('\n')
}

// Returns 'shared' | 'copied' | 'cancelled' | 'unavailable'.
export async function shareResult(result) {
  const text = shareText(result), url = resultUrl(result)
  try {
    const method = chooseShareMethod({ inStoreApp, hasFile: false, canWebShare: Boolean(navigator.share) })
    if (method === 'native') await shareNative({ text, url })
    // No title: chat apps prepend it to the text, which repeats the app name.
    else if (method === 'web') await navigator.share({ text, url })
    else if (navigator.clipboard) { await navigator.clipboard.writeText(`${text}\n${url}`); return 'copied' }
    else return 'unavailable'
    return 'shared'
  } catch (error) {
    if (isShareCancel(error)) return 'cancelled'
    throw error
  }
}

// Sends the card image with the text and link. Returns 'shared' | 'downloaded' | 'cancelled'.
export async function shareCardImage(result, canvas, fileName) {
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
  const file = new File([blob], fileName, { type: 'image/png' })
  const text = shareText(result), url = resultUrl(result)
  try {
    const method = chooseShareMethod({ inStoreApp, hasFile: true, canWebShareFile: Boolean(navigator.canShare?.({ files: [file] })) })
    if (method === 'native') await shareNative({ text, url, file })
    else if (method === 'web') await navigator.share({ files: [file], text: `${text}\n${url}` })
    else {
      const link = document.createElement('a')
      link.href = URL.createObjectURL(file)
      link.download = file.name
      document.body.append(link); link.click(); link.remove()
      setTimeout(() => URL.revokeObjectURL(link.href), 1000)
      return 'downloaded'
    }
    return 'shared'
  } catch (error) {
    if (isShareCancel(error)) return 'cancelled'
    throw error
  }
}
