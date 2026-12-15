<script setup>
import { computed } from 'vue'
import { update } from '../stores/update.js'
import { updateNote, versionLabel } from '../utils/liveUpdate.js'

// From ai-human-scanner. The running version, and in the store app where its over-the-air update stands.
// Changed: colors follow this app's tokens.
const label = computed(() => versionLabel(update))
const note = computed(() => updateNote(update))
</script>

<template>
  <p v-if="label" class="version-line">
    {{ label }}<template v-if="note"> · <span :class="{ 'version-problem': update.status === 'failed' || update.status === 'blocked' }">{{ note }}</span></template>
  </p>
</template>

<style scoped>
.version-line{margin:0;color:var(--muted);font-size:var(--fs-small);line-height:1.5;text-align:center;word-break:keep-all;overflow-wrap:anywhere}
.version-problem{color:var(--caution)}
</style>
