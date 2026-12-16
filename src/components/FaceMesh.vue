<script setup>
// From ai-human-scanner (src/components/FaceMesh.vue): the face's landmark mesh drawn over a camera preview or a
// face photo. Changed: the colour is a prop (each person has their own), and the scanner's "photo with brackets"
// mode is left out. The landmarks are only drawn; nothing here keeps or sends them.
import { watch, ref, onMounted, onBeforeUnmount } from 'vue'
import { FaceLandmarker } from '@mediapipe/tasks-vision'
import { createCoverProjection } from '../utils/faceProjection.js'

// landmarks: one face's points (0-1 of the source). color: 'r,g,b'.
const props = defineProps({ landmarks: Array, mirrored: Boolean, sourceWidth: Number, sourceHeight: Number, bright: Boolean, color: { type: String, default: '146,210,215' } })
const canvas = ref(null)
let resizeObserver

function drawConnections(ctx, points, project, connections) {
  ctx.beginPath()
  for (const { start, end } of connections) {
    if (!points[start] || !points[end]) continue
    const a = project(points[start]), b = project(points[end])
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
  }
  ctx.stroke()
}

function draw() {
  const el = canvas.value
  if (!el) return
  const width = el.clientWidth, height = el.clientHeight
  if (!width || !height) return
  const ratio = window.devicePixelRatio || 1
  el.width = Math.round(width * ratio)
  el.height = Math.round(height * ratio)
  const ctx = el.getContext('2d')
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  const points = props.landmarks
  if (!points?.length) return
  const project = createCoverProjection(props.sourceWidth, props.sourceHeight, width, height, props.mirrored)
  if (!project) return
  const rgb = props.color

  ctx.strokeStyle = `rgba(${rgb},${props.bright ? .55 : .3})`
  ctx.lineWidth = props.bright ? 1 : .65
  drawConnections(ctx, points, project, FaceLandmarker.FACE_LANDMARKS_TESSELATION)

  // The model's face oval ends at the forehead, not the hairline. Keep it subtle and emphasize the features
  // that the landmarks actually locate.
  ctx.strokeStyle = `rgba(${rgb},.3)`
  ctx.lineWidth = 1
  drawConnections(ctx, points, project, FaceLandmarker.FACE_LANDMARKS_FACE_OVAL)
  ctx.strokeStyle = `rgb(${rgb})`
  ctx.lineWidth = props.bright ? 2 : 1.7
  ctx.shadowColor = `rgb(${rgb})`
  ctx.shadowBlur = 5
  for (const connections of [FaceLandmarker.FACE_LANDMARKS_LEFT_EYE, FaceLandmarker.FACE_LANDMARKS_RIGHT_EYE, FaceLandmarker.FACE_LANDMARKS_LEFT_EYEBROW, FaceLandmarker.FACE_LANDMARKS_RIGHT_EYEBROW, FaceLandmarker.FACE_LANDMARKS_LIPS]) {
    drawConnections(ctx, points, project, connections)
  }
  ctx.shadowBlur = 0

  ctx.fillStyle = `rgb(${rgb})`
  for (const point of points) {
    const { x, y } = project(point)
    ctx.beginPath()
    ctx.arc(x, y, props.bright ? 1.5 : 1, 0, Math.PI * 2)
    ctx.fill()
  }
}

watch(() => [props.landmarks, props.mirrored, props.sourceWidth, props.sourceHeight, props.bright, props.color], draw)
onMounted(() => { resizeObserver = new ResizeObserver(draw); resizeObserver.observe(canvas.value); draw() })
onBeforeUnmount(() => resizeObserver?.disconnect())
</script>
<template><canvas ref="canvas" class="face-mesh" aria-hidden="true" /></template>
