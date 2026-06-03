<script setup lang="ts">
defineProps<{
  name: string
  rarity?: string
}>()

const RARITY_COLOR: Record<string, string> = {
  '白色': 'rgba(209,213,219,0.8)',
  '绿色': 'rgba(74,222,128,0.8)',
  '蓝色': 'rgba(96,165,250,0.8)',
  '紫色': 'rgba(192,132,252,0.8)',
  '金色': 'rgba(250,204,21,0.8)',
  '红色': 'rgba(248,113,113,0.8)',
  '彩色': 'rgba(244,114,182,0.8)',
}

const RARITY_BORDER: Record<string, string> = {
  '白色': 'rgba(209,213,219,0.3)',
  '绿色': 'rgba(74,222,128,0.3)',
  '蓝色': 'rgba(96,165,250,0.3)',
  '紫色': 'rgba(192,132,252,0.3)',
  '金色': 'rgba(250,204,21,0.3)',
  '红色': 'rgba(248,113,113,0.3)',
  '彩色': 'rgba(244,114,182,0.3)',
}
</script>

<template>
  <div class="passive-text"
       :style="{ borderColor: rarity ? RARITY_BORDER[rarity] || 'rgba(var(--color-overlay-rgb), 0.1)' : 'rgba(var(--color-overlay-rgb), 0.1)',
                 color: rarity ? RARITY_COLOR[rarity] || 'rgba(var(--color-overlay-rgb), 0.7)' : 'rgba(var(--color-overlay-rgb), 0.7)' }"
       :title="name">
    <span class="passive-text__name">{{ name }}</span>
  </div>
</template>

<style scoped>
.passive-text {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 3px 8px;
  border-radius: 6px;
  background: rgba(var(--color-overlay-rgb), 0.04);
  border: 1px solid;
  cursor: pointer;
  transition: all 0.2s;
  font-size: 11px;
  white-space: nowrap;
}
.passive-text:hover {
  background: rgba(var(--color-overlay-rgb), 0.08);
  transform: scale(1.05);
}
</style>
