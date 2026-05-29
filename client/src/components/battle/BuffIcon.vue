<script setup lang="ts">
defineProps<{
  name: string
  duration?: number
  description?: string
}>()
</script>

<template>
  <div class="buff-text" :title="`${name}${duration ? ` · ${Math.ceil(duration)}s` : ''}${description ? `\n${description}` : ''}`">
    <span class="buff-text__name">{{ name }}</span>
    <span v-if="duration" class="buff-text__duration">{{ Math.ceil(duration) }}s</span>
  </div>
</template>

<style scoped>
.buff-text {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 10px;
  line-height: 1.3;
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.06);
  cursor: default;
  transition: all 0.2s;
}
.buff-text:hover {
  background: rgba(255,255,255,0.08);
  border-color: rgba(212,165,116,0.2);
}
.buff-text__name { color: rgba(255,255,255,0.8); }
.buff-text__duration { color: rgba(255,255,255,0.5); margin-left: 1px; }
</style>
