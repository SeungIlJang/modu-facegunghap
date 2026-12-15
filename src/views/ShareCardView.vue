<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { session } from '../stores/session.js'
import { shareResult, shareCardImage } from '../services/share.js'
const router = useRouter()
const result = computed(() => session.result)
const saveStatus = ref('')
const shareMessages = { shared: '공유 창을 열었어요.', copied: '공유 문구와 링크를 복사했어요. 붙여넣기 해 주세요.', cancelled: '공유를 취소했어요.', unavailable: '이 기기에서는 공유를 쓸 수 없어요.' }
async function share() {
  try { saveStatus.value = shareMessages[await shareResult(result.value)] }
  catch { saveStatus.value = '공유하지 못했어요. 잠시 뒤 다시 시도해 주세요.' }
}
async function saveImage() {
  saveStatus.value = '이미지를 만드는 중이에요.'
  await document.fonts.ready
  const canvas = document.createElement('canvas')
  canvas.width = 1080; canvas.height = 1350
  const ctx = canvas.getContext('2d')
  const palette = getComputedStyle(document.documentElement)
  ctx.fillStyle = palette.getPropertyValue('--share-bg').trim(); ctx.fillRect(0, 0, 1080, 1350)
  ctx.strokeStyle = palette.getPropertyValue('--share-line').trim(); ctx.lineWidth = 16; ctx.strokeRect(42, 42, 996, 1266)
  ctx.fillStyle = palette.getPropertyValue('--share-ink').trim(); ctx.textAlign = 'center'
  ctx.font = '700 48px "Noto Sans KR"'; ctx.fillText('모두의 관상궁합', 540, 170)
  ctx.font = '500 44px "Noto Sans KR"'; ctx.fillText(`${result.value.categoryLabel} 궁합`, 540, 390)
  ctx.font = '900 250px "Noto Sans KR"'; ctx.fillText(String(result.value.score), 540, 700)
  ctx.font = '800 68px "Noto Sans KR"'; ctx.fillText(result.value.grade, 540, 800)
  ctx.font = '500 34px "Noto Sans KR"'; ctx.fillText('가장 잘 맞는 점', 540, 930)
  ctx.font = '700 48px "Noto Sans KR"'; ctx.fillText(result.value.best.title, 540, 995)
  ctx.font = '500 36px "Noto Sans KR"'; ctx.fillText('얼굴 사진 없이 결과만 공유해요', 540, 1180)
  try {
    const outcome = await shareCardImage(result.value, canvas, '모두의-관상궁합.png')
    saveStatus.value = { downloaded: '이미지 저장을 요청했어요.', shared: '공유 창에서 사진에 저장하거나 보낼 수 있어요.', cancelled: '이미지 저장을 취소했어요.' }[outcome]
  } catch { saveStatus.value = '이미지를 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.' }
}
</script>
<template>
  <main v-if="result" class="page stack"><p class="eyebrow">06 · 공유 카드</p><h1>얼굴 없이<br>결과만 공유해요</h1><div class="share-poster"><div class="brand">◉ 모두의 관상궁합</div><div><p>{{ result.categoryLabel }} 궁합</p><div class="score">{{ result.score }}</div><h2>{{ result.grade }}</h2><p>{{ result.best.title }}</p></div><p>재미로 보는 두 사람의 궁합</p></div><p class="muted">공유 카드에는 얼굴 사진이 들어가지 않습니다.</p><div class="button-row"><button class="button" @click="saveImage">이미지 저장</button><button class="button secondary" @click="share">결과 공유</button></div><p v-if="saveStatus" role="status">{{ saveStatus }}</p><router-link class="button ghost" to="/result">결과로</router-link></main>
  <main v-else class="page stack"><h1>공유할 결과가 없어요</h1><img src="/art/empty.svg" class="hero-art" alt="비어 있는 결과를 나타내는 그림"><router-link class="button" to="/">시작하기</router-link></main>
</template>
