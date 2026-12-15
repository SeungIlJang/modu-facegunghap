<script setup>defineProps({ item: Object })</script>
<template>
  <div v-if="item.quote" class="quote">
    <q lang="zh-Hant">{{ item.quote }}</q>
    <p>{{ item.quoteMeaning }}</p>
    <small>{{ item.source }}</small>
  </div>
</template>
