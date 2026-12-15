// From ai-human-scanner. Change: messages in this app's tone.
export async function openCamera(facingMode = 'user') {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('카메라를 쓸 수 없어요. HTTPS 주소인지, 브라우저 권한이 켜져 있는지 확인해 주세요.')
  try { return await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 1280 } } }) }
  catch (error) { if (error.name === 'NotAllowedError') throw new Error('카메라 권한이 꺼져 있어요. 설정에서 카메라를 허용하거나 사진을 골라 주세요.'); throw new Error('카메라를 켜지 못했어요. 다른 앱이 카메라를 쓰고 있는지 확인해 주세요.') }
}
export function stopCamera(stream) { stream?.getTracks().forEach(track => track.stop()) }
export function captureCanvas(video, mirrored = false) {
  const canvas = document.createElement('canvas')
  canvas.width = video.videoWidth
  canvas.height = video.videoHeight
  const context = canvas.getContext('2d')
  if (mirrored) context.setTransform(-1, 0, 0, 1, canvas.width, 0)
  context.drawImage(video, 0, 0)
  return canvas
}
