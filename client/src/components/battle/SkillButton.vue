<script setup lang="ts">
import { computed } from 'vue'
import { qualityTextStyle } from '../../utils/constants'

const props = defineProps<{
  name: string
  index: number
  cooldown: number
  remainingCooldown: number
  rarity?: string
  disabled?: boolean
}>()

const emit = defineEmits<{ click: [index: number] }>()

const isReady = computed(() => props.remainingCooldown <= 0 && !props.disabled)
const cdText = computed(() => {
  if (props.remainingCooldown <= 0) return ''
  return Math.ceil(props.remainingCooldown) + 's'
})

const RARITY_BORDER: Record<string, string> = {
  '白色': 'rgba(209,213,219,0.2)',
  '绿色': 'rgba(74,222,128,0.2)',
  '蓝色': 'rgba(96,165,250,0.2)',
  '紫色': 'rgba(192,132,252,0.2)',
  '金色': 'rgba(250,204,21,0.2)',
  '红色': 'rgba(248,113,113,0.2)',
  '彩色': 'rgba(244,114,182,0.2)',
}

const borderStyle = computed(() => {
  return props.rarity ? { borderColor: RARITY_BORDER[props.rarity] || 'rgba(var(--color-overlay-rgb), 0.06)' } : {}
})

function handleClick() {
  if (isReady.value) emit('click', props.index)
}
</script>

<template>
  <button class="skill-btn" :class="{ 'skill-btn--ready': isReady, 'skill-btn--cd': !isReady }"
          :disabled="!isReady" @click="handleClick"
          :style="borderStyle">
    <span class="skill-btn__name" :style="qualityTextStyle(rarity)">{{ name }}</span>
    <span v-if="!isReady" class="skill-btn__cd">{{ cdText }}</span>
  </button>
</template>

<style scoped>
.skill-btn {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 6px 14px;
  height: 36px;
  border-radius: 6px;
  border: var(--border-section-strong);
  background: var(--bg-section);
  cursor: pointer;
  transition: all 0.2s ease;
  font-family: inherit;
  min-width: 56px;
}
.skill-btn--ready {
  border-color: rgba(110,231,183,0.15);
  background: rgba(110,231,183,0.04);
}
.skill-btn--ready:hover {
  background: rgba(110,231,183,0.1);
  border-color: rgba(110,231,183,0.3);
  box-shadow: 0 0 12px rgba(110,231,183,0.06);
}
.skill-btn--cd {
  opacity: 0.4;
  cursor: not-allowed;
}
.skill-btn__name {
  font-size: 11px;
  font-weight: 600;
  line-height: 1.2;
  text-align: center;
  font-family: "Noto Serif SC", "Source Han Serif SC", serif;
  letter-spacing: 0.05em;
}
.skill-btn__cd {
  font-size: 10px;
  font-weight: 700;
  color: rgba(212, 165, 116, 0.5);
}
</style>
