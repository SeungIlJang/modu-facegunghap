<script setup>defineProps({ item: Object })</script>
<template>
  <div class="compare">
    <div><span class="pill a">첫 번째</span><p><strong>{{ item.basis.a }}점</strong> · {{ item.basis.traitA ?? item.basis.trait }}</p></div>
    <div><span class="pill b">두 번째</span><p><strong>{{ item.basis.b }}점</strong> · {{ item.basis.traitB ?? item.basis.trait }}</p></div>
  </div>
  <p class="muted">관련 부위 · {{ item.basis.part }}</p>
</template>
