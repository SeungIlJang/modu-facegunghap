import { markRaw } from 'vue'
import { rewardGate } from './rewardGate.js'
// Fixture preview links (#/result?demo=high) and the mock-case picker are developer tools.
// They run in `npm run dev`; set VITE_ENABLE_MOCK_PREVIEW=true to keep them in a build for review.
export const previewEnabled = import.meta.env.DEV || import.meta.env.VITE_ENABLE_MOCK_PREVIEW === 'true'

// Mock fixtures load as a separate chunk, and only when previews are on: a release build leaves them out entirely.
let fixtures
const loadFixtures = async () => {
  if (!(import.meta.env.DEV || import.meta.env.VITE_ENABLE_MOCK_PREVIEW === 'true')) throw new Error('preview-disabled')
  return (fixtures ??= (await import('../mock/scenarios.json')).default)
}

export const categories = [
  { key: 'love', label: '연애', art: import.meta.env.BASE_URL + 'art/category-love.svg' },
  { key: 'business', label: '사업', art: import.meta.env.BASE_URL + 'art/category-business.svg' },
  { key: 'friends', label: '친구', art: import.meta.env.BASE_URL + 'art/category-friends.svg' },
  { key: 'family', label: '가족', art: import.meta.env.BASE_URL + 'art/category-family.svg' }
]

export async function getMockPerson(id) { const fixtures = await loadFixtures(); return structuredClone(fixtures.persons[id] || fixtures.persons.a) }
export async function getMockResult(scenario = 'high', category = 'love') { const fixtures = await loadFixtures(); return structuredClone(fixtures.scenarios[scenario]?.results?.[category] || fixtures.scenarios.high.results.love) }
// Face analysis (MediaPipe, about 15MB with its model) loads only when a photo is taken or chosen.
const photoTools = () => import('./facePhoto.js')

// photo → one person: { id, photoId, portrait, scores, values, mesh } (docs/DATA_SHAPE.md).
// mesh: the face's landmarks inside the portrait, kept in memory only so the analysis screen can draw them.
export async function measureFace(photo) {
  if (photo.mockPersonId) return getMockPerson(photo.mockPersonId)
  const [{ photoMetrics, PhotoError, photoMessages }, { buildPerson }] = await Promise.all([photoTools(), import('./faceValues.js')])
  const metrics = photoMetrics(photo)
  const person = metrics && buildPerson({ id: photo.id, photoId: photo.id, portrait: photo.portrait, metrics })
  if (!person) throw new PhotoError('unmeasurable', photoMessages.unmeasurable)
  // Not reactive: 478 points that never change.
  if (photo.mesh) person.mesh = markRaw(photo.mesh)
  return person
}
// Two people and a category → the result (docs/DATA_SHAPE.md). Throws an error with message 'same-photo' when both
// sides are the same face. The people from the developer's mock picker have no measurements, so they still get a
// prepared fixture result.
export async function getCompatibility(personA, personB, category, scenario = 'high') {
  if (personA.photoId === personB.photoId) throw new Error('same-photo')
  if (!personA.values || !personB.values) {
    const fixtures = await loadFixtures()
    return structuredClone(fixtures.scenarios[scenario]?.results?.[category] || fixtures.scenarios.high.results.love)
  }
  const { computeCompatibility } = await import('./compatibilityResult.js')
  return computeCompatibility(personA, personB, category)
}
// The camera screen drives the live preview and decides when to shoot (src/composables/useFaceCamera.js).
// This packages the shot: the captured frame, its still-image detection with exactly one face, and the median
// measurements of the steady frames before it.
export async function capturePhoto(slot, { canvas, result, captureMetrics }) {
  const { photoFromFace } = await photoTools()
  return photoFromFace(canvas, result, 0, `camera-${slot}-${Date.now()}`, captureMetrics)
}

// A chosen photo with exactly one face. Throws a PhotoError whose `code` says why it cannot be used; a photo
// with several faces gives 'many-faces', which the screen can send to the group-photo flow.
// `onStage` (optional) is told which step is running: 'open', 'convert', 'model' or 'faces' (photoStageLabel).
export async function pickPhoto(file, onStage) {
  onStage?.('open')
  const { loadPhotoFile, detectFaces, faceIssue, photoFromFace, PhotoError, photoMessages } = await photoTools()
  const canvas = await loadPhotoFile(file, onStage)
  const result = await detectFaces(canvas, onStage)
  const count = result.faceLandmarks.length
  if (count !== 1) throw new PhotoError(count ? 'many-faces' : 'no-face', photoMessages[count ? 'many-faces' : 'no-face'])
  const issue = faceIssue(result, 0, canvas)
  if (issue) throw new PhotoError(issue, photoMessages[issue])
  return photoFromFace(canvas, result, 0, `${file.name}-${file.size}-${file.lastModified}`)
}

// A photo of several people. Returns the photo to show (an in-memory data URL) and every face found in it,
// each with its box (0-1 of the photo), an issue code ('' when usable), and its photo object when usable.
export async function findFaces(file, onStage) {
  onStage?.('open')
  const { loadPhotoFile, detectFaces, faceIssue, faceBox, photoFromFace, photoMessages } = await photoTools()
  const canvas = await loadPhotoFile(file, onStage)
  const result = await detectFaces(canvas, onStage)
  const fileId = `${file.name}-${file.size}-${file.lastModified}`
  const faces = result.faceLandmarks.map((points, index) => {
    const issue = faceIssue(result, index, canvas)
    return { index, box: faceBox(points), issue, message: issue ? photoMessages[issue] : '', photo: issue ? null : photoFromFace(canvas, result, index, `${fileId}#${index}`) }
  }).sort((a, b) => a.box.left - b.box.left)
  return { image: canvas.toDataURL('image/jpeg', .85), aspect: canvas.width / canvas.height, faces }
}

// The words for each step of preparing a chosen photo. Kept here so the screens do not load the face tools early.
export const photoStageLabel = { open: '사진 여는 중', convert: '사진 변환 중', model: '분석 모델 불러오는 중', faces: '얼굴 찾는 중' }

// Opening the longer readings behind the rewarded ad, the way ai-human-scanner's rewardGate does it: in the store
// app with an ad unit, a short ad comes first; if no ad can be loaded the readings simply open; closed early, they
// stay shut. The website and an app without the ad plugin open them at once.
let adReady = false
// Whether the button should say an ad comes first. Loads the ad ahead of time so the button responds at once.
export async function readingsHaveAd() {
  const hasAds = await rewardGate.hasAds()
  if (hasAds && !adReady) adReady = await rewardGate.prepare()
  return hasAds
}
// → true when the readings may open (the contract in docs/DATA_SHAPE.md).
export async function unlockReadings() {
  // The first load may have failed or still be running; try once more before opening without an ad.
  if (!adReady && await rewardGate.hasAds()) adReady = await rewardGate.prepare()
  const opened = await rewardGate.unlock(adReady)
  // A shown ad is used up. After an ad closed early, load another for the next try.
  adReady = false
  if (!opened) adReady = await rewardGate.prepare()
  return opened
}

export const scenarioNames = ['high', 'middle', 'low', 'long', 'duplicate']
