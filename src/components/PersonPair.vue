<script setup>
const base = import.meta.env.BASE_URL
import { displayName, session } from '../stores/session.js'
defineProps({ compact: { type: Boolean, default: false }, score: { type: Number, default: null } })
</script>
<template>
  <div class="pair" :class="score === null ? 'two' : 'result-pair'">
    <div v-for="slot in ['a','b']" :key="slot" class="person-card">
      <img class="person-portrait" :class="slot" :src="session.people[slot]?.portrait || `${base}art/face-${slot}.svg`" :alt="session.people[slot]?.values ? `${displayName(slot)} 얼굴` : '얼굴 자리 그림'">
      <div><span class="pill" :class="slot">{{ slot === 'a' ? '첫 번째' : '두 번째' }}</span></div>
      <div class="person-name">{{ displayName(slot) }}</div>
    </div>
    <div v-if="score !== null" class="score" style="grid-column:2;grid-row:1" :aria-label="`궁합 점수 ${score}점`">{{ score }}</div>
  </div>
</template>
