<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { session } from '../stores/session.js'
import { getCompatibility } from '../services/compatibility.js'
import ScanFace from '../components/ScanFace.vue'
const router = useRouter(), progress = ref(0), message = ref('두 얼굴을 살펴보는 중')
let timer
onMounted(() => {
  if (!session.people.a || !session.people.b) { router.replace('/prepare'); return }
  const started = performance.now()
  timer = setInterval(async () => {
    progress.value = Math.min(100, Math.round((performance.now() - started) / 35))
    message.value = progress.value < 35 ? '두 얼굴의 특징을 살펴보는 중' : progress.value < 75 ? '서로 닮은 점을 잇는 중' : '궁합 결과를 펼치는 중'
    if (progress.value < 100) return
    clearInterval(timer)
    try { session.result = await getCompatibility(session.people.a, session.people.b, session.category, session.scenario); router.replace('/result') }
    catch (error) { session.error = error.message === 'same-photo' ? '같은 얼굴이 두 자리에 들어 있어요. 다른 사람의 얼굴을 넣어 주세요.' : `궁합을 계산하지 못했어요. ${error.message}`; router.replace('/prepare') }
  }, 70)
})
onUnmounted(() => clearInterval(timer))
</script>
<template>
  <main class="page stack" style="padding-top:var(--space-7)">
    <p class="eyebrow">03 · 분석 중</p><h1>두 얼굴을<br>스캔하고 있어요</h1>
    <div class="card two"><ScanFace v-for="slot in ['a','b']" :key="slot" :side="slot" :person="session.people[slot]" :progress="progress" /></div>
    <div class="progress" role="progressbar" :aria-valuenow="progress" aria-valuemin="0" aria-valuemax="100"><i :style="{width:progress+'%'}"></i></div>
    <p role="status">{{ message }} · {{ progress }}%</p>
    <p class="muted">얼굴 사진과 측정값은 이 기기 안에서만 쓰고, 밖으로 보내지 않아요.</p>
  </main>
</template>
