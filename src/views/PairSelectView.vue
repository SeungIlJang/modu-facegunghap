<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { session, setPerson } from '../stores/session.js'
import { findFaces, measureFace, photoStageLabel } from '../services/compatibility.js'
import ConsentNotice from '../components/ConsentNotice.vue'
import BusyOverlay from '../components/BusyOverlay.vue'
const router = useRouter()
const file = ref(null), first = ref(null), second = ref(null), busy = ref(false), error = ref(''), stage = ref('open'), picking = ref(false)
const askConsent = ref(false)
const group = computed(() => session.group)
const usable = computed(() => group.value?.faces.filter(face => face.photo) ?? [])
const unusable = computed(() => group.value?.faces.filter(face => !face.photo) ?? [])
function choose() {
  if (!session.consent) { askConsent.value = true; return }
  file.value?.click()
}
function agreed() { askConsent.value = false; file.value?.click() }
async function onFile(event) {
  const selected = event.target.files?.[0]
  event.target.value = ''
  if (!selected) return
  busy.value = true; picking.value = true; stage.value = 'open'; error.value = ''; first.value = null; second.value = null; session.group = null
  try {
    session.group = await findFaces(selected, step => { stage.value = step })
    // With exactly two usable faces, left to right is a sensible start. Either can be swapped.
    if (usable.value.length === 2) { first.value = usable.value[0].index; second.value = usable.value[1].index }
  } catch (caught) { error.value = caught.message }
  finally { busy.value = false; picking.value = false }
}
function select(face) {
  if (!face.photo) return
  const n = face.index
  if (first.value === n) first.value = null
  else if (second.value === n) second.value = null
  else if (first.value === null) first.value = n
  else second.value = n
}
const order = n => first.value === n ? '첫 번째' : second.value === n ? '두 번째' : ''
const markStyle = ({ box }) => {
  // The landmarks stop at the hairline and the chin, so the ring is drawn a little larger than the face.
  const padX = box.width * .12, padY = box.height * .1
  return { left: `${(box.left - padX) * 100}%`, top: `${(box.top - padY) * 100}%`, width: `${(box.width + 2 * padX) * 100}%`, height: `${(box.height + 2 * padY) * 100}%` }
}
const position = face => group.value.faces.filter(other => other.box.left <= face.box.left).length
async function done() {
  busy.value = true; error.value = ''
  try {
    const pick = n => group.value.faces.find(face => face.index === n).photo
    const [a, b] = await Promise.all([measureFace(pick(first.value)), measureFace(pick(second.value))])
    setPerson('a', a); setPerson('b', b)
    router.push('/prepare')
  } catch (caught) { error.value = caught.message }
  finally { busy.value = false }
}
</script>
<template>
  <main class="page stack">
    <div><p class="eyebrow">02 · 함께 찍은 사진</p><h1>두 얼굴을 골라 주세요</h1><p class="muted">두 사람이 함께 나온 사진에서 찾은 얼굴을 눌러 첫 번째와 두 번째로 지정해요.</p></div>
    <ConsentNotice v-if="askConsent" @agree="agreed" />
    <input ref="file" type="file" accept="image/*,.heic,.heif" hidden @change="onFile">
    <div class="card">
      <div class="face-select-stage">
        <img v-if="group" :src="group.image" alt="고른 사진">
        <img v-else src="/art/group-photo.svg" alt="여러 사람이 함께 나온 사진을 나타내는 그림">
        <template v-if="group">
          <button v-for="face in group.faces" :key="face.index" class="face-select-mark live" :class="{ b: second === face.index, unusable: !face.photo }" :style="markStyle(face)" :disabled="!face.photo || busy"
            :aria-label="`왼쪽에서 ${position(face)}번째 얼굴 ${face.photo ? order(face.index) || '선택' : '사용할 수 없음'}`" @click="select(face)">{{ order(face.index) || (face.photo ? position(face) : '×') }}</button>
        </template>
        <BusyOverlay v-if="picking" :label="photoStageLabel[stage]" />
      </div>
      <p class="muted">{{ group ? '테두리를 누르면 순서대로 지정돼요. 다시 누르면 풀려요.' : '사진을 고르면 얼굴을 찾아 테두리로 표시해요.' }}</p>
    </div>
    <div v-if="error" class="notice" role="alert">{{ error }}</div>
    <template v-if="group && !busy">
      <div v-if="!group.faces.length" class="notice" role="alert">얼굴을 찾지 못했어요. 두 사람의 얼굴이 정면으로 잘 보이는 사진을 골라 주세요.</div>
      <div v-else-if="group.faces.length === 1" class="notice">얼굴이 하나뿐이에요. 두 사람이 나온 사진을 고르거나 각각 촬영해 주세요.</div>
      <div v-else-if="group.faces.length > 2" class="notice">여러 얼굴이 보여요. 궁합을 볼 두 사람만 골라 주세요.</div>
      <div v-if="unusable.length && group.faces.length > 1" class="notice">
        <strong>× 표시한 얼굴은 쓸 수 없어요</strong>
        <p v-for="face in unusable" :key="face.index">왼쪽에서 {{ position(face) }}번째: {{ face.message }}</p>
      </div>
      <div v-if="group.faces.length > 1 && usable.length < 2" class="notice">쓸 수 있는 얼굴이 두 개보다 적어요. 다른 사진을 고르거나 각각 촬영해 주세요.</div>
    </template>
    <div class="button-row"><button class="button ghost" :disabled="busy" @click="choose">{{ group ? '다른 사진 고르기' : '사진 고르기' }}</button><button class="button" :disabled="first === null || second === null || busy" @click="done">두 사람 지정</button></div>
    <router-link to="/prepare" class="button ghost">각각 준비하기</router-link>
  </main>
</template>
