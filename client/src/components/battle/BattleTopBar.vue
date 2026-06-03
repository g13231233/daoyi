<script setup lang="ts">
import { MAP_NAMES } from '../../utils/constants'

const props = defineProps<{
  mapId: number
  battleActive: boolean
  battleResult: any
  waveCurrent?: number
  waveTotal?: number
  autoBattle?: boolean
}>()

const emit = defineEmits<{
  retreat: []
  'update:autoBattle': [value: boolean]
}>()

</script>

<template>
  <div class="battle-topbar corner-mark">
    <div class="battle-topbar__left">
      <!-- Status indicator -->
      <span v-if="battleActive && !battleResult" class="battle-topbar__status battle-topbar__status--fighting">
        <span class="battle-topbar__pulse"></span>战斗中
      </span>
      <span v-else-if="battleResult?.victory" class="battle-topbar__status battle-topbar__status--victory">胜利</span>
      <span v-else-if="battleResult && !battleResult.victory" class="battle-topbar__status battle-topbar__status--defeat">败阵</span>

      <!-- Map name -->
      <h1 class="battle-topbar__map-name">{{ MAP_NAMES[mapId] || `地图 ${mapId}` }}</h1>

      <!-- Wave info -->
      <span v-if="waveTotal" class="battle-topbar__wave">第 {{ waveCurrent || 1 }} 波 / 共 {{ waveTotal }} 波</span>
    </div>

    <div class="battle-topbar__right">
      <!-- Auto-battle toggle -->
      <button v-if="battleActive && !battleResult"
              class="auto-toggle"
              :class="{ 'auto-toggle--on': autoBattle }"
              @click="emit('update:autoBattle', !autoBattle)">
        {{ autoBattle ? '自动' : '手动' }}
      </button>

      <!-- Retreat button (top-right, shown during battle) -->
      <button v-if="battleActive && !battleResult" class="battle-topbar__retreat-btn" @click="emit('retreat')">
        撤退
      </button>
    </div>
  </div>
</template>

<style scoped>
.battle-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  background: var(--bg-modal-content);
  border: var(--border-section);
  border-radius: 0.5rem;
  flex-wrap: wrap;
  gap: 8px;
}
.battle-topbar__left {
  display: flex;
  align-items: center;
  gap: 10px;
}
.battle-topbar__right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.battle-topbar__status {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 10px;
  padding: 3px 8px;
  border-radius: 999px;
  font-weight: 500;
}
.battle-topbar__status--fighting {
  background: rgba(110,231,183,0.1);
  border: 1px solid rgba(110,231,183,0.15);
  color: #6ee7b7;
}
.battle-topbar__status--victory {
  background: rgba(110,231,183,0.1);
  border: 1px solid rgba(110,231,183,0.15);
  color: #6ee7b7;
}
.battle-topbar__status--defeat {
  background: rgba(220, 76, 60, 0.1);
  border: 1px solid rgba(220, 76, 60, 0.15);
  color: #dc4c3c;
}
.battle-topbar__pulse {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #6ee7b7;
  box-shadow: 0 0 4px rgba(110, 231, 183, 0.3);
  animation: pulse-dot 1.5s ease-in-out infinite;
}

.battle-topbar__map-name {
  font-size: 15px;
  font-weight: 700;
  color: #d4a574;
  font-family: 'Noto Serif SC', 'STSong', serif;
}

.battle-topbar__wave {
  font-size: 10px;
  color: rgba(var(--color-overlay-rgb), 0.3);
  padding: 2px 6px;
  border-radius: 4px;
  background: rgba(var(--color-overlay-rgb), 0.03);
}



.auto-toggle {
  padding: 4px 12px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 600;
  border: 1px solid var(--border-subtle-3);
  background: rgba(var(--color-overlay-rgb), 0.03);
  color: rgba(var(--color-overlay-rgb), 0.35);
  cursor: pointer;
  transition: all 0.2s;
  font-family: inherit;
  letter-spacing: 0.05em;
  line-height: 1.4;
}
.auto-toggle--on {
  border-color: rgba(110,231,183,0.2);
  background: rgba(110,231,183,0.08);
  color: #6ee7b7;
}
.auto-toggle--on:hover {
  background: rgba(110,231,183,0.14);
  border-color: rgba(110,231,183,0.35);
}
.auto-toggle:not(.auto-toggle--on):hover {
  background: rgba(var(--color-overlay-rgb), 0.06);
  color: rgba(var(--color-overlay-rgb), 0.5);
}

.battle-topbar__retreat-btn {
  padding: 4px 14px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 500;
  border: 1px solid rgba(220, 76, 60, 0.15);
  background: rgba(220, 76, 60, 0.08);
  color: #dc4c3c;
  cursor: pointer;
  transition: all 0.2s;
  font-family: inherit;
  letter-spacing: 0.05em;
  line-height: 1.4;
}
.battle-topbar__retreat-btn:hover {
  background: rgba(220, 76, 60, 0.15);
  border-color: rgba(220, 76, 60, 0.25);
}

@keyframes pulse-dot {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.3; }
}
</style>
