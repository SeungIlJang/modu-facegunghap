<script setup>
const base = import.meta.env.BASE_URL
import { computed, watchEffect } from 'vue'
import { useRouter } from 'vue-router'
import { session, resetSession } from '../stores/session.js'
import { categories, getCompatibility } from '../services/compatibility.js'
import PersonPair from '../components/PersonPair.vue'
import BasisCompare from '../components/BasisCompare.vue'
const router = useRouter()
watchEffect(() => { if (!session.result) router.replace('/prepare') })
const result = computed(() => session.result)
// The fixture results from the developer's mock picker have no level, so theirs comes from the score.
const gradeNumber = computed(() => result.value?.gradeLevel ?? (result.value?.score >= 85 ? 5 : result.value?.score >= 70 ? 4 : result.value?.score >= 55 ? 3 : result.value?.score >= 40 ? 2 : 1))
async function changeCategory(event) { session.category = event.target.value; session.result = await getCompatibility(session.people.a,session.people.b,session.category,session.scenario) }
function restart() { resetSession(); router.push('/') }
</script>
<template>
  <main v-if="result" class="page stack reveal">
    <div><p class="eyebrow">04 · 궁합 결과</p><h1>우리의 관상궁합</h1></div>
    <section class="card" style="text-align:center"><PersonPair :score="result.score" /><p>100점 만점</p><img class="grade-badge" :src="`${base}art/grade-${gradeNumber}.svg`" alt=""><h2>{{ result.grade }}</h2><p v-if="result.summary">{{ result.summary }}</p><p class="muted">{{ result.categoryLabel }} 궁합 · 재미로 보는 결과</p></section>
    <label><span class="field-label">다른 분야로 바꿔 보기</span><select class="field" :value="session.category" @change="changeCategory"><option v-for="category in categories" :key="category.key" :value="category.key">{{ category.label }}</option></select></label>
    <section class="card"><p class="eyebrow">가장 잘 맞는 점</p><h2>{{ result.best.title }}</h2><p>{{ result.best.reading }}</p><BasisCompare v-if="result.best.basis" :item="result.best" /></section>
    <section class="card"><p class="eyebrow">서로 조심할 점</p><h2>{{ result.caution.title }}</h2><p>{{ result.caution.reading }}</p><BasisCompare v-if="result.caution.basis" :item="result.caution" /></section>
    <router-link class="button" to="/detail">자세히 비교하기 →</router-link>
    <div class="button-row"><router-link class="button secondary" to="/share-card">공유하기</router-link><button class="button ghost" @click="restart">다시 하기</button></div>
  </main>
</template>
