<script setup>
import { computed } from 'vue'
import { update } from '../stores/update.js'
import { updateMessage } from '../utils/liveUpdate.js'

// From ai-human-scanner. Tells the user that the store app is updating itself. Never appears on the website.
// Changed: colors follow this app's tokens.
const message = computed(() => updateMessage(update))
const percent = computed(() => update.status === 'downloading' && Number.isFinite(update.percent) ? Math.max(0, Math.min(100, update.percent)) : null)
</script>

<template>
  <div v-if="message" class="notice update-banner" role="status">
    <p>{{ message }}</p>
    <div v-if="update.status !== 'ready'" class="update-track" :class="{ 'update-unknown': percent === null }">
      <span :style="percent === null ? undefined : { width: percent + '%' }"></span>
    </div>
  </div>
</template>

<style scoped>
.update-banner{text-align:center}
.update-banner p{margin:0;font-weight:600}
.update-track{height:5px;margin-top:8px;border-radius:3px;background:var(--line);overflow:hidden}
.update-track span{display:block;height:100%;border-radius:3px;background:var(--primary);transition:width .2s linear}
/* Progress unknown: a sliding bar instead of a filled one. */
.update-unknown span{width:35%;animation:update-slide 1.2s ease-in-out infinite alternate}
@keyframes update-slide{from{transform:translateX(0)}to{transform:translateX(186%)}}
</style>
