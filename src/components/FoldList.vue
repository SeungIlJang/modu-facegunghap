<script setup>
import { ref } from 'vue'
// Shows the first item; the rest sit in one folded list the person can open.
defineProps({ items: { type: Array, required: true }, itemKey: { type: String, default: 'key' } })
const open = ref(false)
</script>
<template>
  <slot v-if="items.length" :item="items[0]" />
  <details v-if="items.length > 1" class="fold-list" @toggle="open = $event.target.open">
    <summary>나머지 {{ items.length - 1 }}개 {{ open ? '접기' : '더보기' }}</summary>
    <div class="stack">
      <template v-for="item in items.slice(1)" :key="item[itemKey]"><slot :item="item" /></template>
    </div>
  </details>
</template>
