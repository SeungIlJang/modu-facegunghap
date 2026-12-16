<script setup>
import { computed, defineAsyncComponent, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { capturePhoto, measureFace } from '../services/compatibility.js'
import { session, setPerson } from '../stores/session.js'
import { useFaceCamera } from '../composables/useFaceCamera.js'
import ConsentNotice from '../components/ConsentNotice.vue'
// Loaded with the camera: the mesh needs MediaPipe's landmark tables.
const FaceMesh = defineAsyncComponent(() => import('../components/FaceMesh.vue'))
const meshColors = { a: '146,210,215', b: '240,178,192' }
const route = useRoute(), router = useRouter()
const slot = computed(() => route.params.slot === 'b' ? 'b' : 'a')
const { video, frame, facing, status, busy, guideReady, failed, landmarks, sourceSize, start, switchCamera, requestCapture } = useFaceCamera({
  enabled: () => session.consent,
  async onShot(shot) {
    try {
      const person = await measureFace(await capturePhoto(slot.value, shot))
      setPerson(slot.value, person)
      router.push('/prepare')
    } catch (error) {
      status.value = error.message
      setTimeout(start, 1500)
    }
  }
})
async function agree() { await nextTick(); start() }
const headline = computed(() => failed.value === 'permission' ? '카메라 권한이 거부되었어요'
  : failed.value ? '카메라를 쓸 수 없어요'
  : busy.value ? '촬영하는 중' : guideReady.value ? '촬영 준비 완료' : '얼굴을 맞추는 중')
</script>
<template>
  <main class="page stack">
    <div><p class="eyebrow">02 · 얼굴 촬영</p><h1>{{ slot === 'a' ? '첫 번째' : '두 번째' }} 사람 차례</h1><p class="muted">이마부터 턱까지 가이드 안에 맞춰 주세요.</p></div>
    <ConsentNotice v-if="!session.consent" @agree="agree" />
    <template v-else>
      <div ref="frame" class="face-guide live" :class="{ ready: guideReady }">
        <video ref="video" autoplay muted playsinline :class="{ mirrored: facing === 'user' }" aria-label="카메라 미리보기"></video>
        <FaceMesh v-if="landmarks" :landmarks="landmarks" :mirrored="facing === 'user'" :source-width="sourceSize.width" :source-height="sourceSize.height" :color="meshColors[slot]" :bright="guideReady" />
      </div>
      <div class="notice" role="status" aria-atomic="true"><strong>{{ headline }}</strong><br>{{ status }}</div>
      <div v-if="failed" class="button-row"><button class="button secondary" @click="start">다시 시도</button><router-link class="button ghost" to="/prepare">사진 선택</router-link></div>
      <div v-else class="button-row"><button class="button" :disabled="!guideReady || busy" @click="requestCapture">촬영</button><button class="button secondary" :disabled="busy" @click="switchCamera">카메라 전환</button></div>
      <p class="muted">정면을 보고 밝은 곳에서 얼굴이 선명하게 보이도록 해 주세요. 얼굴이 안정되면 자동으로 촬영돼요.</p>
    </template>
    <router-link class="button ghost" to="/prepare">준비 화면으로</router-link>
  </main>
</template>
