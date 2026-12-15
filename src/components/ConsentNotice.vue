<script setup>
import { session } from '../stores/session.js'
const emit = defineEmits(['agree'])
function agree() { session.consent = true; emit('agree') }
</script>
<template>
  <section class="notice stack" aria-labelledby="consent-title">
    <strong id="consent-title">찍기 전에 확인해 주세요</strong>
    <p>두 사람의 얼굴을 함께 봐요. 내가 아닌 사람의 얼굴을 찍거나 사진을 고를 때는 그 사람에게 먼저 물어봐 주세요.</p>
    <p class="muted">사진은 이 기기 안에서만 분석하고, 저장하거나 밖으로 보내지 않아요. 처음 화면으로 돌아가거나 앱을 닫으면 지워져요.</p>
    <button class="button" @click="agree">동의를 받았어요</button>
  </section>
</template>
