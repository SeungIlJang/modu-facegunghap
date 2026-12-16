// The live camera with automatic capture, from ai-human-scanner's CameraView.vue.
// The preview tracks one face (MediaPipe VIDEO mode), checks framing, facing, open eyes, a closed mouth, light and
// sharpness on every inference, and shoots once enough steady frames agree. The shot is checked again as a still
// image (exactly one face) and compared with the median of the steady frames.
// The camera is released when the page goes to the background and reopened on return.
import { ref, shallowRef, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { openCamera, stopCamera, captureCanvas } from '../services/cameraService.js'
import { faceFraming, createAutoCaptureGate, hasClosedEye, faceExpression } from '../utils/autoCapture.js'
import { checkCapturedFace, isFacingCamera } from '../utils/captureQuality.js'
import { extractFaceMetrics, measureFaceDetails, medianFaceMetrics, stableMetricKeys } from '../services/faceMeasurements.js'

// `onShot({ canvas, result, captureMetrics })` receives an accepted shot. The camera is already released.
// `enabled()` lets the screen hold the camera back (for example until consent is confirmed).
export function useFaceCamera({ onShot, enabled = () => true }) {
  const video = ref(null), frame = ref(null), stream = shallowRef(null), facing = ref('user')
  const status = ref('카메라를 준비하는 중이에요'), busy = ref(false)
  const guideReady = ref(false), failed = ref(''), hasFace = ref(false)
  // The tracked face's landmarks and the frame they were found in, for the mesh drawn over the preview.
  const landmarks = shallowRef(null), sourceSize = shallowRef({ width: 0, height: 0 })
  let getDetector, detector, frameId, run = 0, active = true
  let nextInferenceAt = 0, lastTimestamp = 0, autoRetryAfter = 0
  let pendingHint, hintSince = 0
  let trackingCanvas, trackingContext, qualityCanvas
  const captureGate = createAutoCaptureGate()

  const nextTimestamp = () => (lastTimestamp = Math.max(performance.now(), lastTimestamp + 1))
  function cancelFrame() { if (frameId != null) { cancelAnimationFrame(frameId); frameId = null } }
  function releaseCamera() {
    cancelFrame()
    stopCamera(stream.value)
    stream.value = null
    landmarks.value = null
    if (video.value) video.value.srcObject = null
  }
  function schedule(token) {
    if (!active || token !== run || !stream.value || busy.value) return
    // Driven by the display: on iPhone a camera stream's own frame callbacks can stand still.
    frameId = requestAnimationFrame(() => { frameId = null; processFrame(token) })
  }
  function processFrame(token) {
    if (!active || token !== run || !stream.value || busy.value) return
    const now = performance.now()
    try {
      if (video.value?.readyState >= 2 && video.value.videoWidth > 0 && now >= nextInferenceAt) {
        const result = trackFace()
        hasFace.value = result.faceLandmarks.length > 0
        landmarks.value = result.faceLandmarks[0] ?? null
        if (sourceSize.value.width !== trackingCanvas.width || sourceSize.value.height !== trackingCanvas.height) sourceSize.value = { width: trackingCanvas.width, height: trackingCanvas.height }
        let measurements
        if (now >= autoRetryAfter) {
          const guidance = captureGuidance(result, video.value.videoWidth, video.value.videoHeight, trackingCanvas)
          guideReady.value = guidance.ready
          showHint(guidance.message, now)
          if (captureGate.update(guidance, now, guidance.metrics)) measurements = captureGate.recentMeasurements(now)
        }
        const finishedAt = performance.now()
        nextInferenceAt = Math.max(now + 65, finishedAt + (finishedAt - now))
        if (measurements) { shoot(measurements); return }
      }
    } catch (error) {
      fail('analysis', `얼굴 분석 중 오류가 났어요. ${error.message}`)
      return
    }
    schedule(token)
  }
  function trackFace() {
    if (!trackingCanvas) { trackingCanvas = document.createElement('canvas'); trackingContext = trackingCanvas.getContext('2d') }
    const { videoWidth, videoHeight } = video.value
    const scale = Math.min(1, 640 / Math.max(videoWidth, videoHeight))
    const width = Math.round(videoWidth * scale), height = Math.round(videoHeight * scale)
    if (trackingCanvas.width !== width) trackingCanvas.width = width
    if (trackingCanvas.height !== height) trackingCanvas.height = height
    trackingContext.drawImage(video.value, 0, 0, width, height)
    return detector.detectForVideo(trackingCanvas, nextTimestamp())
  }
  function captureGuidance(result, width, height, canvas) {
    const framing = faceFraming(result.faceLandmarks[0], width, height, frame.value.clientWidth, frame.value.clientHeight)
    if (!framing.ready) return framing
    if (!isFacingCamera(result.facialTransformationMatrixes[0])) return { ...framing, ready: false, message: '카메라를 정면으로 바라봐 주세요.' }
    const expressions = result.faceBlendshapes[0]?.categories
    if (hasClosedEye(expressions)) return { ...framing, ready: false, message: '두 눈을 뜨고 카메라를 바라봐 주세요.' }
    const expression = faceExpression(expressions)
    if (expression.mouthOpen > .55) return { ...framing, ready: false, message: '입을 가볍게 다물고 같은 표정을 유지해 주세요.' }
    qualityCanvas ??= document.createElement('canvas')
    const points = result.faceLandmarks[0]
    const qualityIssue = checkCapturedFace(canvas, points, qualityCanvas)
    if (qualityIssue) return { ...framing, ready: false, message: qualityIssue }
    const metrics = extractFaceMetrics(measureFaceDetails(points, canvas.width / canvas.height))
    if (!metrics) return { ...framing, ready: false, message: '이마와 턱이 모두 보이도록 카메라를 맞춰 주세요.' }
    return { ...framing, metrics, expression }
  }
  function showHint(message, now) {
    if (message !== pendingHint) { pendingHint = message; hintSince = now }
    // A blink or a brief tracking drop should not flash a new prompt.
    if (now - hintSince >= 300) status.value = message
  }
  function fail(kind, message) {
    ++run
    releaseCamera()
    hasFace.value = false
    guideReady.value = false
    busy.value = false
    failed.value = kind
    status.value = message
  }
  async function start() {
    if (!enabled()) return
    const token = ++run
    releaseCamera()
    busy.value = false
    failed.value = ''
    hasFace.value = false
    guideReady.value = false
    captureGate.reset()
    pendingHint = undefined
    autoRetryAfter = 0
    status.value = '카메라를 준비하는 중이에요'
    let acquired
    try {
      acquired = await openCamera(facing.value)
      if (!active || token !== run) { stopCamera(acquired); return }
      stream.value = acquired
      // Another app or the OS can take the camera away.
      acquired.getVideoTracks()[0]?.addEventListener('ended', () => {
        if (active && stream.value === acquired) fail('ended', '카메라 연결이 끊겼어요. 다시 시도해 주세요.')
      })
      await nextTick()
      video.value.srcObject = acquired
      await video.value.play()
      if (!active || token !== run) { stopCamera(acquired); return }
      status.value = '얼굴 분석 모델을 준비하는 중이에요'
      getDetector ??= (await import('../services/faceDetector.js')).getDetector
      detector = await getDetector('VIDEO')
      if (!active || token !== run) return
      status.value = '얼굴을 가이드 안에 맞춰 주세요'
      nextInferenceAt = 0
      schedule(token)
    } catch (error) {
      if (token !== run) { stopCamera(acquired); return }
      fail(/권한/.test(error.message) ? 'permission' : 'camera', error.message)
    }
  }
  function switchCamera() {
    if (busy.value) return
    facing.value = facing.value === 'user' ? 'environment' : 'user'
    start()
  }
  function requestCapture() {
    if (busy.value || performance.now() < autoRetryAfter) return
    const measurements = captureGate.recentMeasurements(performance.now())
    if (measurements) shoot(measurements)
    else if (guideReady.value) status.value = '잠시만 그대로 있어 주세요. 여러 장면을 확인하고 있어요.'
  }
  async function shoot(measurements) {
    if (!hasFace.value || busy.value || !detector || !video.value) return
    busy.value = true
    status.value = '얼굴을 촬영하고 확인하는 중이에요'
    const token = ++run
    cancelFrame()
    try {
      const canvas = captureCanvas(video.value, facing.value === 'user')
      // The still-image check looks at the exact captured frame and rejects extra faces.
      const result = (await getDetector('IMAGE')).detect(canvas)
      if (!active || token !== run) return
      if (result.faceLandmarks.length !== 1) {
        status.value = result.faceLandmarks.length ? '여러 얼굴이 보여요. 한 사람만 촬영해 주세요.' : '촬영 순간 얼굴을 찾지 못했어요. 다시 시도해 주세요.'
        await resume(token)
        return
      }
      const guidance = captureGuidance(result, canvas.width, canvas.height, canvas)
      if (!guidance.ready) { status.value = guidance.message; await resume(token); return }
      const median = medianFaceMetrics(measurements)
      if (stableMetricKeys.some(key => Math.abs(median[key] - guidance.metrics[key]) > 5)) {
        status.value = '촬영 순간 얼굴이 움직였어요. 정면을 보고 그대로 있어 주세요.'
        await resume(token)
        return
      }
      releaseCamera()
      status.value = '촬영했어요'
      await onShot({ canvas, result, captureMetrics: medianFaceMetrics([...measurements, guidance.metrics]) })
    } catch (error) {
      status.value = `촬영 중 오류가 났어요. ${error.message}`
      await resume(token)
    }
  }
  async function resume(token) {
    if (!active || token !== run) return
    try {
      detector = await getDetector('VIDEO')
      if (!active || token !== run) return
      captureGate.reset()
      guideReady.value = false
      pendingHint = undefined
      autoRetryAfter = performance.now() + 1200
      busy.value = false
      schedule(token)
    } catch (error) {
      fail('analysis', `얼굴 분석 중 오류가 났어요. ${error.message}`)
    }
  }
  // Mobile browsers freeze or drop the stream in the background, so release it and reopen on return.
  function onVisibilityChange() {
    if (document.hidden) {
      if (!stream.value) return
      ++run
      releaseCamera()
      hasFace.value = false
      guideReady.value = false
      status.value = '카메라를 잠시 멈췄어요'
    } else if (!stream.value && !failed.value && !busy.value) start()
  }
  onMounted(() => { document.addEventListener('visibilitychange', onVisibilityChange); start() })
  onBeforeUnmount(() => { active = false; ++run; document.removeEventListener('visibilitychange', onVisibilityChange); releaseCamera() })

  return { video, frame, stream, facing, status, busy, guideReady, failed, landmarks, sourceSize, start, switchCamera, requestCapture, releaseCamera }
}
