<script setup>
import { computed, onMounted, ref, watchEffect } from 'vue'
import { useRouter } from 'vue-router'
import { session } from '../stores/session.js'
import { rewardGate } from '../services/rewardGate.js'
import QuoteBlock from '../components/QuoteBlock.vue'
const router = useRouter()
watchEffect(() => { if (!session.result) router.replace('/prepare') })
const result = computed(() => session.result)
// The rewarded ad, the way ai-human-scanner does it: in the store app with an ad unit, a short ad comes first.
// If no ad can be loaded the readings simply open; closed early, they stay shut. Once open, they stay open for this
// pair without another ad. The website and an app without the ad plugin open them at once.
const busy = ref(false), hasAds = ref(false), adReady = ref(false), notice = ref('')
onMounted(async () => {
  if (session.unlocked || !result.value?.locked.length) return
  hasAds.value = await rewardGate.hasAds()
  adReady.value = await rewardGate.prepare()
})
async function unlock() {
  if (busy.value) return
  busy.value = true
  notice.value = ''
  try {
    // The first load may have failed or still be running; try once more before opening without an ad.
    if (hasAds.value && !adReady.value) adReady.value = await rewardGate.prepare()
    session.unlocked = await rewardGate.unlock(adReady.value)
    if (!session.unlocked) {
      notice.value = '광고를 끝까지 보면 풀이가 열려요.'
      // A shown ad is used up. Load another for the next try.
      adReady.value = await rewardGate.prepare()
    }
  } finally { busy.value = false }
}
</script>
<template>
  <main v-if="result" class="page stack">
    <router-link to="/result" class="button ghost">← 결과 홈</router-link>
    <div><p class="eyebrow">05 · 자세히 보기</p><h1>두 사람을 나란히</h1><p class="muted">막대는 얼굴에서 읽은 두 사람의 성향 점수(0~100)예요.</p></div>
    <section class="stack"><h2>성향 비교</h2><div v-for="item in result.traits" :key="item.key" class="card"><div class="button-row"><h3>{{ item.label }}</h3><span class="pill a">{{ item.relation }}</span></div><div class="compare"><div><span class="pill a">첫 번째 {{ item.a }}</span><div class="meter"><i :style="{width:item.a+'%'}"></i></div></div><div><span class="pill b">두 번째 {{ item.b }}</span><div class="meter b"><i :style="{width:item.b+'%'}"></i></div></div></div><p class="muted">{{ item.reading }}</p></div></section>
    <section class="stack section"><h2>운 비교</h2><div v-for="item in result.fortunes" :key="item.key" class="card"><h3>{{ item.label }}</h3><div class="compare"><div><span class="pill a">첫 번째 {{ item.a }}</span><div class="meter"><i :style="{width:item.a+'%'}"></i></div></div><div><span class="pill b">두 번째 {{ item.b }}</span><div class="meter b"><i :style="{width:item.b+'%'}"></i></div></div></div><p class="muted">{{ item.reading }}</p></div></section>
    <section v-if="result.parts.length" class="stack section"><h2>부위 비교</h2><div v-for="item in result.parts" :key="item.key" class="card"><h3>{{ item.part }}</h3><div class="compare"><div><span class="pill a">첫 번째</span><p>{{ item.a.band }}<br>{{ item.a.reading }}</p><QuoteBlock :item="item.a" /></div><div><span class="pill b">두 번째</span><p>{{ item.b.band }}<br>{{ item.b.reading }}</p><QuoteBlock :item="item.b" /></div></div><QuoteBlock v-if="item.quote" :item="item" /></div></section>
    <section v-if="result.locked.length" class="stack section"><h2>더 자세한 풀이</h2><div v-if="!session.unlocked" class="card"><p>풀이 {{ result.locked.length }}가지가 접혀 있어요.</p><button class="button" :disabled="busy" @click="unlock">{{ hasAds ? '광고 보고 ' : '' }}풀이 {{ result.locked.length }}가지 열기</button><p v-if="hasAds" class="muted">짧은 광고를 끝까지 보면 열려요.</p><p v-if="notice" role="status">{{ notice }}</p></div><details v-for="item in session.unlocked ? result.locked : []" :key="item.title"><summary>{{ item.title }}</summary><p>{{ item.reading }}</p></details></section>
    <div class="notice section"><strong>책의 내용과 앱의 놀이 규칙</strong><p>부위별 풀이와 한자 원문은 모두의 인성측정이 옮긴 《신상전편》의 내용으로, 한 사람의 부위에 대한 말이에요. 두 사람을 짝짓는 궁합 규칙과 점수, 등급, 궁합 풀이는 이 앱이 정한 놀이 규칙이에요.</p></div>
  </main>
</template>
