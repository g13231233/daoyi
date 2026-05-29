<script setup lang="ts">
import { computed } from 'vue'
import MonsterUnit from './MonsterUnit.vue'
import PlayerUnit from './PlayerUnit.vue'

const props = defineProps<{
  mapId: number
  monsters: any[]
  player: any
  playerName: string
  floats: any[]
  floatColors: Record<string, string>
  isPreview?: boolean
}>()

function floatsForMonster(idx: number) {
  return props.floats.filter((f: any) => f.target === 'monster' && f.targetIdx === idx)
}
const playerFloats = computed(() => props.floats.filter((f: any) => f.target === 'player'))

function getMapBg(mapId: number) {
  return `url(/bg/map${mapId}.jpg)`
}
</script>

<template>
  <div class="battle-arena" :style="{ '--map-bg': getMapBg(mapId) }">
    <div class="battle-arena__monsters">
      <div v-for="(m, mi) in monsters" :key="m.id" class="entity-cell">
        <MonsterUnit :monster="m" :index="mi" :is-dead="!isPreview && m.hp <= 0" />
        <div class="entity-floats">
          <div v-for="f in floatsForMonster(mi)" :key="f.id"
               class="float-num" :class="'fn-' + f.type"
               :style="{ '--x': f.xOffset + 'px' }">{{ f.text }}</div>
        </div>
      </div>
    </div>
    <div class="battle-arena__vs">
      <span class="battle-arena__vs-line"></span>
      <span class="battle-arena__vs-text">VS</span>
      <span class="battle-arena__vs-line"></span>
    </div>
    <div class="battle-arena__player-area">
      <div class="entity-cell">
        <PlayerUnit v-if="player" :player="player" :name="playerName" />
        <div class="entity-floats">
          <div v-for="f in playerFloats" :key="f.id"
               class="float-num" :class="'fn-' + f.type"
               :style="{ '--x': f.xOffset + 'px' }">{{ f.text }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.battle-arena {
  position: relative; border-radius: 0.5rem;
  background: linear-gradient(160deg, rgba(17,17,24,0.95) 0%, rgba(10,10,15,0.98) 100%);
  border: 1px solid rgba(255,255,255,0.04);
  box-shadow: 0 2px 8px rgba(0,0,0,0.4); padding: 28px 16px; overflow: hidden;
  display: flex; flex-direction: column;
}
.battle-arena__monsters { display: flex; align-items: flex-start; justify-content: center; gap: 12px; flex-wrap: wrap; }
.battle-arena__vs { display: flex; align-items: center; gap: 16px; padding: 12px 10%; }
.battle-arena__vs-line { flex: 1; height: 1px; background: linear-gradient(90deg, transparent, rgba(212,165,116,0.2), rgba(212,165,116,0.35), rgba(212,165,116,0.2), transparent); }
.battle-arena__vs-text { font-size: 14px; font-weight: 800; color: #d4a574; font-family: 'Noto Serif SC', serif; letter-spacing: 0.15em; }
.battle-arena__player-area { display: flex; justify-content: center; gap: 8px; }
.entity-cell { position: relative; display: flex; flex-direction: column; align-items: center; }
.entity-floats { position: absolute; bottom: 100%; left: 50%; pointer-events: none; z-index: 30; width: 0; height: 0; }
.float-num { position: absolute; bottom: 0; left: 0; font-weight: 800; white-space: nowrap; font-family: 'Noto Serif SC', serif; pointer-events: none; }
</style>
