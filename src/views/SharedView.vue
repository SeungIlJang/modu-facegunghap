<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { decodeShare } from '../services/shareCode.js'
// A result sent by someone else. The link holds five values (shareCode.js); the grade, summary and readings are
// rebuilt here from the rule and text files. No face, nickname or trait score travels with it.
const route = useRoute()
const shared = computed(() => decodeShare(route.params.code))
// Offer the store app only where one exists for this phone and its listing is public.
const agent = navigator.userAgent
const store = /Android/i.test(agent) ? __STORES__.android : /iPhone|iPad|iPod/.test(agent) ? __STORES__.ios : null
</script>
<template>
  <main v-if="shared" class="page stack"><p class="eyebrow">공유받은 궁합</p><h1>두 사람의 결과를<br>받았어요</h1><div class="share-poster"><div class="brand">◉ 모두의 관상궁합</div><div><p>{{ shared.categoryLabel }} 궁합</p><div class="score">{{ shared.score }}</div><h2>{{ shared.grade }}</h2><p>가장 잘 맞는 점 · {{ shared.best.title }}</p></div><p>얼굴 사진은 공유하지 않았어요</p></div>
    <section class="card"><p class="eyebrow">{{ shared.grade }}</p><p>{{ shared.summary }}</p><p class="muted">{{ shared.gradeDescription }}</p></section>
    <section class="card"><p class="eyebrow">가장 잘 맞는 점</p><h2>{{ shared.best.title }}</h2><p>{{ shared.best.reading }}</p></section>
    <section class="card"><p class="eyebrow">서로 조심할 점</p><h2>{{ shared.caution.title }}</h2><p>{{ shared.caution.reading }}</p></section>
    <div class="notice">결과는 앱이 정한 놀이 규칙으로 본 재미용 궁합이에요. 링크에는 점수와 풀이 이름만 담겨 있어요. 내 얼굴과 다른 사람의 얼굴로 새 궁합을 볼 수 있어요.</div>
    <a v-if="store" class="button" :href="store.url">나도 해보기 · {{ store.label }}</a>
    <router-link class="button" :class="{ secondary: store }" to="/">{{ store ? '설치 없이 웹에서 해보기' : '나도 해보기 →' }}</router-link></main>
  <main v-else class="page stack"><p class="eyebrow">공유받은 궁합</p><h1>결과를 불러오지 못했어요</h1><img src="/art/empty.svg" class="hero-art" alt="비어 있는 결과를 나타내는 그림"><p>링크가 잘렸거나 예전 형식의 링크예요. 대신 직접 궁합을 봐 보세요.</p><router-link class="button" to="/">궁합 보러 가기 →</router-link></main>
</template>
