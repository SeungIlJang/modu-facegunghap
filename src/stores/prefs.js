import { ref, watch } from 'vue'

// Shared display preferences. Both are applied once at startup so a saved choice survives a reload.
export const theme = ref(localStorage.getItem('fg-theme') || 'light')
export const reducedMotion = ref(localStorage.getItem('fg-motion') === 'reduce')

watch(theme, value => {
  document.documentElement.dataset.theme = value
  localStorage.setItem('fg-theme', value)
}, { immediate: true })

watch(reducedMotion, value => {
  const motion = value ? 'reduce' : 'normal'
  document.documentElement.dataset.motion = motion
  localStorage.setItem('fg-motion', motion)
}, { immediate: true })
