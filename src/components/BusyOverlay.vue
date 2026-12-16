<script setup>
// Laid over the place a chosen photo will appear while it is opened, converted and searched for faces.
// The ring only rotates (a transform), so it keeps turning even while face detection holds the main thread.
defineProps({ label: { type: String, required: true }, round: { type: Boolean, default: false } })
</script>
<template>
  <div class="busy-overlay" :class="{ round }" role="status" aria-live="polite">
    <span class="busy-ring" aria-hidden="true"></span>
    <span class="busy-label">{{ label }}</span>
  </div>
</template>
