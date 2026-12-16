<script setup>
const base = import.meta.env.BASE_URL
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { session, displayName, fillSlot, setPerson } from '../stores/session.js'
import { pickPhoto, measureFace, photoStageLabel, scenarioNames, previewEnabled } from '../services/compatibility.js'
import ConsentNotice from '../components/ConsentNotice.vue'
import BusyOverlay from '../components/BusyOverlay.vue'
const router = useRouter()
const file = ref(null)
const chosenSlot = ref('a')
const askConsent = ref(false)
const busy = ref(false)
const stage = ref('open')
const both = computed(() => !!session.people.a && !!session.people.b)
const duplicateMessage = '같은 사진을 두 번 넣었어요. 다른 사진을 골라 주세요.'
function pick(slot) {
  chosenSlot.value = slot
  if (!session.consent) { askConsent.value = true; return }
  file.value?.click()
}
// Runs inside the consent button's click, so the browser still lets it open the file picker.
function agreed() { askConsent.value = false; file.value?.click() }
async function onFile(event) {
  const selected = event.target.files?.[0]
  event.target.value = ''
  if (!selected) return
  const slot = chosenSlot.value
  busy.value = true
  stage.value = 'open'
  session.error = ''
  try {
    const photo = await pickPhoto(selected, step => { stage.value = step })
    const other = session.people[slot === 'a' ? 'b' : 'a']
    if (other?.photoId === photo.id) { session.error = duplicateMessage; return }
    setPerson(slot, await measureFace(photo))
  } catch (error) {
    session.error = error.message
  } finally { busy.value = false }
}
async function setScenario(value) {
  session.scenario = value
  if (value === 'duplicate') { await fillSlot('a','a'); await fillSlot('b','a'); session.error = '같은 사진을 두 번 넣었어요. 다른 사진을 골라 주세요.' }
  else if (value === 'low') { await fillSlot('a','c'); await fillSlot('b','d') }
  else if (value === 'middle') { await fillSlot('a','a'); await fillSlot('b','c') }
  else { await fillSlot('a','a'); await fillSlot('b','b') }
  if (value === 'long') { session.names.a = '무지개처럼 긴 첫 번째 별명입니다'; session.names.b = '두 번째 사람의 긴 별명입니다' }
}
function continueToAnalysis() {
  if (session.people.a?.photoId === session.people.b?.photoId) { session.error = duplicateMessage; return }
  router.push('/analysis')
}
</script>
<template>
  <main class="page stack">
    <div><p class="eyebrow">01 · 두 사람 준비</p><h1>얼굴 두 장을<br>준비해 주세요</h1><p class="muted">두 사람을 같은 방식으로 보여 드려요. 별명은 선택 사항이에요.</p></div>
    <ConsentNotice v-if="askConsent" @agree="agreed" />
    <div class="two">
      <section v-for="slot in ['a','b']" :key="slot" class="card person-card stack">
        <div class="busy-host portrait"><img class="person-portrait" :class="slot" :src="session.people[slot]?.portrait || `${base}art/face-${slot}.svg`" :alt="session.people[slot] ? `${displayName(slot)} 얼굴` : '얼굴을 넣을 자리'"><BusyOverlay v-if="busy && chosenSlot === slot" round :label="photoStageLabel[stage]" /></div>
        <div><span class="pill" :class="slot">{{ slot === 'a' ? '첫 번째' : '두 번째' }}</span><div class="person-name">{{ displayName(slot) }}</div></div>
        <div class="stack"><router-link class="button" :to="`/capture/${slot}`">{{ session.people[slot] ? '다시 촬영' : '촬영' }}</router-link><button class="button secondary" :disabled="busy" @click="pick(slot)">사진 선택</button></div>
      </section>
    </div>
    <input ref="file" type="file" accept="image/*,.heic,.heif" hidden @change="onFile">
    <button class="button ghost" @click="router.push('/pair-select')">같이 찍은 사진 한 장으로 →</button>
    <div class="two"><label v-for="slot in ['a','b']" :key="slot"><span class="field-label">{{ slot === 'a' ? '첫 번째' : '두 번째' }} 별명</span><input v-model="session.names[slot]" class="field" maxlength="40" placeholder="선택"></label></div>
    <div v-if="session.error" class="notice" role="alert">{{ session.error }}</div>
    <details v-if="previewEnabled"><summary>개발용 미리보기 경우</summary><label class="field-label" for="scenario">결과 경우</label><select id="scenario" class="field" :value="session.scenario" @change="setScenario($event.target.value)"><option v-for="name in scenarioNames" :key="name" :value="name">{{ name }}</option></select><p class="muted">개발용 화면 확인 도구예요. 실제 얼굴 대신 미리 만든 사람으로 두 자리를 채워요.</p></details>
    <div class="bottom-actions"><button class="button" style="width:100%" :disabled="!both" @click="continueToAnalysis">궁합 보기 →</button></div>
  </main>
</template>
