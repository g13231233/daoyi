<script setup lang="ts">
import { computed, ref, watch, onUnmounted } from 'vue'
import { QUALITY_HEX, getEquipImage, ITEM_QUALITIES } from '../../utils/constants'
import { useCharacterStore } from '../../stores/character'

const props = defineProps<{
  result: any
  mapId: number
  characterId?: string
  restartDelay?: number
}>()

const emit = defineEmits<{
  goBack: []
  restart: []
}>()

const delay = computed(() => props.restartDelay ?? 3)

// 自动再次挑战倒计时
const countdown = ref(0)
let timer: ReturnType<typeof setInterval> | null = null

function cancelTimer() {
  if (timer !== null) { clearInterval(timer); timer = null }
  countdown.value = 0
}

watch(() => props.result, (res) => {
  cancelTimer()
  if (res?.victory && delay.value > 0) {
    countdown.value = delay.value
    const deadline = Date.now() + delay.value * 1000
    timer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
      countdown.value = remaining
      if (remaining <= 0) {
        cancelTimer()
        emit('restart')
      }
    }, 200)
  }
}, { immediate: true })

onUnmounted(() => {
  cancelTimer()
})

const characterStore = useCharacterStore()

const victory = computed(() => props.result?.victory)
const rewards = computed(() => props.result?.rewards || props.result)

const myId = computed(() => props.characterId || characterStore.character?.characterId || '')

const myItems = computed(() => {
  if (!rewards.value?.items) return []
  return rewards.value.items.filter((item: any) => {
    if (item.type === 'spiritStones') return false
    if (!myId.value) return true
    return !item.memberId || item.memberId === myId.value
  })
})

function itemQuality(item: any): string | undefined {
  return item.quality || ITEM_QUALITIES[item.name]
}

function itemColor(quality?: string): string {
  return quality ? (QUALITY_HEX[quality] || '#d1d5db') : '#d1d5db'
}

function itemGlow(quality?: string): string {
  if (!quality) return 'transparent'
  const c = QUALITY_HEX[quality]
  return c || 'transparent'
}

function dropIconStyle(item: any) {
  const q = itemQuality(item)
  const qColor = QUALITY_HEX[q || ''] || '#d1d5db'
  return {
    borderColor: qColor,
    backgroundImage: `url(${getEquipImage(item.name)})`,
    boxShadow: `0 0 12px ${qColor}33`,
  }
}
</script>

<template>
  <div class="battle-result" :class="{ 'battle-result--victory': victory, 'battle-result--defeat': !victory }">
    <div class="battle-result__inner corner-mark">
      <div class="battle-result__icon" :class="victory ? 'icon-victory' : 'icon-defeat'">
        {{ victory ? '胜' : '败' }}
      </div>
      <h2 class="battle-result__title" :class="victory ? 'title-victory' : 'title-defeat'">
        {{ victory ? '战斗胜利' : '败阵' }}
      </h2>
      <div class="ink-divider my-4"></div>

      <div v-if="victory && rewards" class="battle-result__rewards">
        <div class="battle-result__reward-row">
          <span class="battle-result__reward-label">修为</span>
          <span class="battle-result__reward-value--exp">+{{ Math.floor(rewards.totalExp || rewards.exp || 0).toLocaleString() }}</span>
        </div>
        <div class="battle-result__reward-row">
          <span class="battle-result__reward-label">灵石</span>
          <span class="battle-result__reward-value--gold">+{{ Math.floor(rewards.spiritStones || 0).toLocaleString() }}</span>
        </div>

        <div v-if="rewards.bonusExp" class="battle-result__reward-row battle-result__reward-row--bonus">
          <span class="battle-result__reward-label">额外修为</span>
          <span class="battle-result__reward-value--exp">+{{ Math.floor(rewards.bonusExp) }}</span>
        </div>

        <div v-if="myItems.length" class="battle-result__drops">
          <div class="battle-result__drops-title">
            <span class="battle-result__drops-line"></span>
            <span>掉落物品</span>
            <span class="battle-result__drops-line"></span>
          </div>
          <div class="battle-result__drop-grid">
            <div v-for="(item, i) in myItems" :key="item.name + '-' + i" class="battle-result__drop-card">
              <div class="battle-result__drop-icon" :style="dropIconStyle(item)"></div>
              <span class="battle-result__drop-name" :style="{ color: itemColor(itemQuality(item)) }">{{ item.name }}</span>
            </div>
          </div>
        </div>
      </div>

      <div v-else class="battle-result__defeat-text">
        {{ result?.message || '修为不足，继续修炼吧' }}
      </div>

      <div class="battle-result__actions">
        <button v-if="victory" class="btn-primary btn-sm" @click="emit('restart')">
          {{ countdown > 0 ? `再次挑战 (${countdown}s)` : '再次挑战' }}
        </button>
        <button class="btn-secondary btn-sm" @click="emit('goBack')">
          返回地图
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.battle-result {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 50;
  background: var(--bg-modal-overlay);
  backdrop-filter: blur(8px);
  animation: result-fade-in 0.3s ease;
}
.battle-result__inner {
  background: var(--bg-modal-content);
  border-radius: 12px;
  padding: 32px 40px;
  min-width: 300px;
  text-align: center;
}
.battle-result--victory .battle-result__inner {
  border: 1px solid rgba(110,231,183,0.2);
  box-shadow: 0 0 40px rgba(110,231,183,0.05);
}
.battle-result--defeat .battle-result__inner {
  border: 1px solid rgba(220, 76, 60, 0.2);
}
.battle-result__icon {
  font-size: 36px;
  font-weight: 800;
  font-family: "Noto Serif SC", "Source Han Serif SC", serif;
  margin-bottom: 8px;
  line-height: 1;
}
.icon-victory { color: #6ee7b7; }
.icon-defeat { color: #dc4c3c; }
.battle-result__title {
  font-size: 18px;
  font-weight: 800;
  font-family: "Noto Serif SC", "Source Han Serif SC", serif;
}
.title-victory { color: #6ee7b7; }
.title-defeat { color: #dc4c3c; }
.battle-result__rewards { text-align: left; margin-bottom: 20px; }
.battle-result__reward-row {
  display: flex;
  justify-content: space-between;
  padding: 4px 0;
  font-size: 13px;
}
.battle-result__reward-row--bonus { opacity: 0.6; font-size: 11px; }
.battle-result__reward-label { color: rgba(var(--color-overlay-rgb), 0.4); }
.battle-result__reward-value--exp { color: #6ee7b7; font-weight: 600; }
.battle-result__reward-value--gold { color: #d4a574; font-weight: 600; }

/* === Drops section — image grid style === */
.battle-result__drops {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid rgba(var(--color-overlay-rgb), 0.04);
}
.battle-result__drops-title {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
  font-size: 12px;
  color: rgba(var(--color-overlay-rgb), 0.3);
  letter-spacing: 0.1em;
}
.battle-result__drops-line {
  flex: 1;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(212, 165, 116, 0.15), rgba(212, 165, 116, 0.25), rgba(212, 165, 116, 0.15), transparent);
}
.battle-result__drop-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: center;
}
.battle-result__drop-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: 64px;
  animation: drop-item-in 0.4s ease both;
}
.battle-result__drop-card:nth-child(1) { animation-delay: 0s; }
.battle-result__drop-card:nth-child(2) { animation-delay: 0.08s; }
.battle-result__drop-card:nth-child(3) { animation-delay: 0.16s; }
.battle-result__drop-card:nth-child(4) { animation-delay: 0.24s; }
.battle-result__drop-card:nth-child(5) { animation-delay: 0.32s; }
.battle-result__drop-card:nth-child(6) { animation-delay: 0.4s; }
.battle-result__drop-card:nth-child(7) { animation-delay: 0.48s; }
.battle-result__drop-card:nth-child(8) { animation-delay: 0.56s; }
.battle-result__drop-icon {
  width: 54px;
  height: 54px;
  border: 2px solid;
  border-radius: 8px;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
  background-color: rgba(255, 255, 255, 0.03);
  transition: transform 0.25s ease, box-shadow 0.25s ease;
  cursor: default;
}
.battle-result__drop-icon:hover {
  transform: scale(1.12);
  box-shadow: 0 0 20px currentColor !important;
}
.battle-result__drop-name {
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.03em;
  white-space: nowrap;
  text-shadow: 0 0 8px transparent;
  transition: text-shadow 0.3s;
}
.battle-result__drop-card:hover .battle-result__drop-name {
  text-shadow: 0 0 10px currentColor;
}

@keyframes drop-item-in {
  from {
    opacity: 0;
    transform: translateY(10px) scale(0.85);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.battle-result__defeat-text { color: rgba(var(--color-overlay-rgb), 0.4); font-size: 13px; margin-bottom: 16px; }
.battle-result__actions { display: flex; gap: 10px; justify-content: center; }

@keyframes result-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
</style>
