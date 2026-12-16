// Turns a camera frame or a chosen photo into the photo object that measureFace() reads.
// Everything stays in memory. Nothing here writes to storage or sends anything off the device.
import { getDetector, loadImage } from './faceDetector.js'
import { isFacingCamera, checkCapturedFace } from '../utils/captureQuality.js'
import { portraitSquare, pointsInSquare } from '../utils/faceProjection.js'
import { measureFaceShape } from './faceShapeScore.js'
import { extractFaceMetrics, measureFaceDetails } from './faceMeasurements.js'

const MAX_SIDE = 1280
// A face narrower than this in the (at most 1280px) photo is too small to measure its proportions reliably.
const MIN_FACE_WIDTH = 100
const PORTRAIT_SIZE = 256

export class PhotoError extends Error {
  constructor(code, message, detail) { super(message); this.code = code; this.detail = detail }
}

export const photoMessages = {
  'not-image': '이미지 파일을 골라 주세요.',
  'unsupported': '이 사진 형식은 열 수 없어요. 휴대폰 사진 앱에서 JPG로 저장하거나 다른 사진을 골라 주세요.',
  'no-face': '얼굴을 찾지 못했어요. 정면 얼굴이 잘 보이는 사진을 골라 주세요.',
  'many-faces': '여러 얼굴이 보여요. 한 사람만 나온 사진을 고르거나, 같이 찍은 사진 한 장으로 골라 주세요.',
  'not-front': '얼굴이 옆이나 위아래로 돌아가 있어요. 정면을 바라보는 사진을 골라 주세요.',
  'quality': '얼굴이 너무 어둡거나 밝거나 흐려요. 얼굴이 선명하게 나온 사진을 골라 주세요.',
  'too-small': '얼굴이 너무 작게 나왔어요. 얼굴이 크게 나온 사진을 골라 주세요.',
  'unmeasurable': '이마부터 턱까지 다 보이는 사진을 골라 주세요.',
  'model': '얼굴 분석 모델을 불러오지 못했어요. 연결 상태를 확인하고 다시 시도해 주세요.'
}

// `onStage` below is told which step is running ('convert', 'model', 'faces'); compatibility.js has the words.
// Lets the screen draw the new message before work that holds the main thread. Never waits long: a hidden tab
// gets no animation frame, so a timer ends the wait as well.
const nextPaint = () => new Promise(resolve => {
  const timer = setTimeout(resolve, 120)
  requestAnimationFrame(() => setTimeout(() => { clearTimeout(timer); resolve() }, 0))
})

export function faceBox(points) {
  let left = 1, top = 1, right = 0, bottom = 0
  for (const { x, y } of points) { left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y) }
  return { left, top, width: right - left, height: bottom - top }
}

// Formats a phone camera saves that the web view cannot always open itself. HEIC/HEIF (iPhone, many Android
// phones) opens in Safari but not in Chrome or the Android app, so it is converted to JPEG on the device first.
const HEIF_TYPES = /^image\/(heic|heif)(-sequence)?$/i
const HEIF_NAME = /\.(heic|heif|hif)$/i
const IMAGE_NAME = /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif|hif)$/i
// The ISO-BMFF brands of HEIF stills: bytes 4-8 are 'ftyp', 8-12 the brand.
const HEIF_BRANDS = ['heic', 'heix', 'heim', 'heis', 'hevc', 'hevx', 'mif1', 'msf1', 'mif2']
async function isHeif(file) {
  if (HEIF_TYPES.test(file.type) || HEIF_NAME.test(file.name ?? '')) return true
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const text = String.fromCharCode(...head)
  return text.slice(4, 8) === 'ftyp' && HEIF_BRANDS.includes(text.slice(8, 12))
}
// Some pickers hand over a photo with no type at all, so the name and the contents decide too.
const looksLikeImage = file => file?.type?.startsWith('image/') || (!file?.type && IMAGE_NAME.test(file?.name ?? ''))

async function openImage(blob) {
  const url = URL.createObjectURL(blob)
  try { return await loadImage(url) } finally { URL.revokeObjectURL(url) }
}
// The converter (about 3MB, libheif) loads only when a photo needs it, and works in memory like the rest.
async function heifToJpeg(file) {
  const { heicTo } = await import('heic-to')
  return heicTo({ blob: file, type: 'image/jpeg', quality: .92 })
}

// Reads a chosen file into a canvas no larger than 1280px, in the orientation the user sees (as ai-human-scanner).
// A format the web view cannot open is converted first; only when that fails too does the user get a message.
export async function loadPhotoFile(file, onStage) {
  if (!file || (!looksLikeImage(file) && !(await isHeif(file)))) throw new PhotoError('not-image', photoMessages['not-image'])
  let image = await openImage(file).catch(() => null)
  if (!image && await isHeif(file)) {
    onStage?.('convert')
    image = await heifToJpeg(file).then(openImage).catch(() => null)
  }
  if (!image || !image.naturalWidth) throw new PhotoError('unsupported', photoMessages.unsupported)
  const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.naturalWidth * scale)
  canvas.height = Math.round(image.naturalHeight * scale)
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
  return canvas
}

export async function detectFaces(canvas, onStage) {
  try {
    // The model message appears only when loading really takes a moment (the first photo), not on every photo.
    const slow = setTimeout(() => onStage?.('model'), 150)
    const detector = await getDetector('IMAGE').finally(() => clearTimeout(slow))
    onStage?.('faces')
    await nextPaint()
    return detector.detect(canvas)
  }
  catch (error) {
    if (/SIMD/.test(error.message)) throw new PhotoError('model', error.message)
    throw new PhotoError('model', photoMessages.model)
  }
}

// The same checks the camera and ai-human-scanner's photo upload use, for one face of a detection result.
// Returns an issue code, or '' when the face can be measured.
export function faceIssue(result, index, canvas) {
  const points = result.faceLandmarks[index]
  if (faceBox(points).width * canvas.width < MIN_FACE_WIDTH) return 'too-small'
  if (!isFacingCamera(result.facialTransformationMatrixes?.[index])) return 'not-front'
  if (checkCapturedFace(canvas, points)) return 'quality'
  if (!extractFaceMetrics(measureFaceDetails(points, canvas.width / canvas.height))) return 'unmeasurable'
  return ''
}

// A square crop around the face, shown in the person's circle. It lives only in memory with the session.
export function cropPortrait(canvas, points) {
  const { x, y, side } = portraitSquare(points, canvas.width, canvas.height)
  const out = document.createElement('canvas')
  out.width = out.height = PORTRAIT_SIZE
  const context = out.getContext('2d')
  context.fillStyle = '#E5EFEB'
  context.fillRect(0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE)
  context.drawImage(canvas, x, y, side, side, 0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE)
  return out.toDataURL('image/jpeg', .85)
}

// The photo object: the landmarks of one face, the photo's aspect ratio, and, from the camera, the median of
// several steady frames. The full photo is not kept. `mesh` is the same landmarks placed inside the portrait, for
// the scan animation on the analysis screen.
export function photoFromFace(canvas, result, index, id, captureMetrics = null) {
  const landmarks = result.faceLandmarks[index]
  const mesh = pointsInSquare(landmarks, portraitSquare(landmarks, canvas.width, canvas.height), canvas.width, canvas.height)
  return { id, aspect: canvas.width / canvas.height, landmarks, captureMetrics, portrait: cropPortrait(canvas, landmarks), mesh }
}

// The measurements behind the scores, as ai-human-scanner's analysis screen computes them: the camera's multi-frame
// median when there is one, otherwise the photo's own landmarks, with the left-right balance from the photo.
export function photoMetrics(photo) {
  const symmetry = measureFaceShape(photo.landmarks, photo.aspect)?.total
  if (photo.captureMetrics) return { ...photo.captureMetrics, ...(Number.isFinite(symmetry) ? { symmetry } : {}) }
  return extractFaceMetrics(measureFaceDetails(photo.landmarks, photo.aspect, symmetry))
}
