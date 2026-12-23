<script setup>
import { useRouter } from 'vue-router'
import { categories } from '../services/compatibility.js'
import { session, resetSession } from '../stores/session.js'
import UpdateBanner from '../components/UpdateBanner.vue'
const router = useRouter()
function start(key) { resetSession(); session.category = key; router.push('/prepare') }
</script>
<template>
  <main class="page stack">
    <UpdateBanner />
    <div><p class="eyebrow">FACE TO FACE</p><h1>우리 둘,<br>어떤 조합일까?</h1><p class="muted">얼굴의 특징으로 함께 웃으며 보는 관상궁합</p></div>
    <img src="/art/hero-pair.svg" class="hero-art" alt="같은 크기로 마주 보는 두 얼굴 그림">
    <section><h2>어떤 사이가 궁금해요?</h2><div class="category-grid">
      <button v-for="category in categories" :key="category.key" class="category-card" @click="start(category.key)">
        <img :src="category.art" alt=""><strong>{{ category.label }}</strong><div class="muted">궁합 보기 →</div>
      </button>
    </div></section>
    <router-link class="button ghost" to="/guide">처음이라면 · 사용법 보기 →</router-link>
    <div class="notice"><strong>재미로 보는 궁합</strong><br>얼굴 특징으로 만든 놀이 결과예요. 다른 사람을 촬영하거나 사진을 고를 때는 먼저 동의를 받아 주세요.</div>
  </main>
</template>
