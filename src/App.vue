<script setup>
import { useRoute } from 'vue-router'
import './stores/prefs.js'
const route = useRoute()
</script>
<template>
  <div class="shell">
    <header class="topbar">
      <router-link to="/" class="brand">◉ 모두의 관상궁합</router-link>
      <router-link v-if="route.path !== '/settings'" to="/settings" class="icon-link" aria-label="설정">⚙</router-link>
      <router-link v-else to="/" class="icon-link" aria-label="처음으로">×</router-link>
    </header>
    <router-view />
  </div>
</template>
