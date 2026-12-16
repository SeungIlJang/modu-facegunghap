<script setup>
// One person's face on the analysis screen, the way ai-human-scanner's ScanAnimation shows it: the face photo,
// its landmark mesh, and a line sweeping up and down. In this app each person has their own colour.
// A person from the developer's preview has a drawing and no mesh, so only the line moves over it.
import { defineAsyncComponent } from 'vue'
import { displayName } from '../stores/session.js'
// The mesh needs MediaPipe's landmark tables, which are already loaded by the time a real face gets here.
const FaceMesh = defineAsyncComponent(() => import('./FaceMesh.vue'))
defineProps({ side: { type: String, required: true }, person: { type: Object, default: null }, progress: { type: Number, default: 0 } })
const base = import.meta.env.BASE_URL
const colors = { a: '146,210,215', b: '240,178,192' }
</script>
<template>
  <div class="person-card">
    <div class="scan-face" :class="[side, { photo: !!person?.mesh }]">
      <img :src="person?.portrait || `${base}art/face-${side}.svg`" :alt="person?.values ? `${displayName(side)} 얼굴` : '얼굴 자리 그림'">
      <FaceMesh v-if="person?.mesh" :landmarks="person.mesh" :source-width="1" :source-height="1" :color="colors[side]" bright />
      <span class="scan-line" aria-hidden="true"></span>
      <span class="scan-info" aria-hidden="true">SCANNING // {{ progress }}%</span>
    </div>
    <div><span class="pill" :class="side">{{ side === 'a' ? '첫 번째' : '두 번째' }}</span></div>
    <div class="person-name">{{ displayName(side) }}</div>
  </div>
</template>
