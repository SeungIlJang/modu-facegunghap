// From ai-human-scanner (src/utils/liveUpdate.js), unchanged.
// Decides whether the store app should replace its web bundle with the published one, and says why not.
// `own` is the ota-version.json inside the running bundle; `latest` is ota/latest.json on the site.
export function updateDecision(own, latest) {
  if (!own?.version) return { update: false, reason: 'no-own' }
  if (!latest?.version || !latest.url) return { update: false, reason: 'no-latest' }
  // The updater plugin rejects a download that comes without a checksum.
  if (!latest.checksum) return { update: false, reason: 'no-checksum' }
  // A bundle built for a different native shell may call plugins this app does not have.
  if (own.nativeApi !== latest.nativeApi) return { update: false, reason: 'native-mismatch' }
  if (own.version === latest.version) return { update: false, reason: 'same' }
  return { update: true, reason: 'newer' }
}

export const shouldUpdate = (own, latest) => updateDecision(own, latest).update

// What the home screen banner says about the update. An empty message means there is nothing to show.
export function updateMessage({ status, percent }) {
  if (status === 'downloading') {
    const known = Number.isFinite(percent) && percent >= 0 && percent <= 100
    return known ? `새 버전을 받는 중이에요… ${Math.round(percent)}%` : '새 버전을 받는 중이에요…'
  }
  if (status === 'applying') return '업데이트를 적용하는 중이에요. 잠시만 기다려 주세요.'
  if (status === 'ready') return '새 버전을 받았어요. 다음에 앱을 열 때 적용됩니다.'
  return ''
}

// The version shown on the home screen: which bundle is running, when it was built, and the app's own version.
export function versionLabel({ version, built, native }) {
  if (!version) return ''
  const parts = [`버전 ${version.slice(0, 8)}`]
  const date = built ? new Date(built) : null
  if (date && !Number.isNaN(date.getTime())) {
    const two = number => String(number).padStart(2, '0')
    parts.push(`${date.getMonth() + 1}월 ${date.getDate()}일 ${two(date.getHours())}:${two(date.getMinutes())} 빌드`)
  }
  if (native) parts.push(`앱 ${native}`)
  return parts.join(' · ')
}

// One line next to the version that says where the update stands, including why it did not happen.
// A silent failure is what made a stuck app impossible to diagnose, so every outcome has words.
const BLOCKED = {
  'no-own': '이 앱에 버전 파일이 없어 업데이트를 확인할 수 없습니다',
  'no-latest': '최신 버전 정보를 받지 못했습니다',
  'no-checksum': '게시된 버전에 검증 값이 없습니다',
  'native-mismatch': '새 버전은 스토어에서 앱을 업데이트해야 받을 수 있습니다'
}
export function updateNote({ status, error }) {
  if (status === 'checking') return '업데이트 확인 중…'
  if (status === 'current') return '최신 버전입니다'
  if (status === 'downloading') return '새 버전 받는 중'
  if (status === 'applying') return '새 버전 적용 중'
  if (status === 'ready') return '다음 실행 때 새 버전 적용'
  if (status === 'blocked') return BLOCKED[error] ?? '업데이트를 확인할 수 없습니다'
  if (status === 'failed') return error ? `업데이트 실패: ${error}` : '업데이트 실패'
  return ''
}
