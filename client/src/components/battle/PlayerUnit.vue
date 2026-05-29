<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  player: any
  name: string
  avatar?: string | null
  isTeammate?: boolean
  compact?: boolean
}>()

const hpPercent = computed(() => {
  if (!props.player || props.player.maxHp <= 0) return 0
  return Math.min(100, Math.max(0, (props.player.hp / props.player.maxHp) * 100))
})
const hpText = computed(() => `${Math.max(0, Math.floor(props.player.hp))} / ${props.player.maxHp}`)
const isDanger = computed(() => props.player.hp / props.player.maxHp < 0.25)

const buffList = computed(() => {
  if (!props.player.buffs) return []
  return props.player.buffs.map((b: any) => ({
    name: b.name || b.type,
    duration: b.duration,
  }))
})

const negativeTypes = new Set(['burn', 'heal_block', 'poison', 'weakness', 'slow', 'curse'])

const statusEffects = computed(() => {
  const p = props.player
  const effects: { type: string; name: string; value?: number; duration?: number }[] = []
  if (p.shield > 0) effects.push({ type: 'shield', name: '护盾', value: Math.floor(p.shield) })
  if (p.monsterBurnRemaining > 0) effects.push({ type: 'burn', name: '灼烧', duration: p.monsterBurnRemaining })
  if (p.healBlocked) effects.push({ type: 'heal_block', name: '禁疗' })
  if (p.buffs) {
    for (const b of p.buffs) {
      if (b.type === 'attackBoost') effects.push({ type: 'attack_boost', name: b.name })
      if (b.type === 'regen') effects.push({ type: 'regen', name: b.name })
      if (b.type === 'speedBoost') effects.push({ type: 'speed_boost', name: b.name })
    }
  }
  return effects
})

const positiveEffects = computed(() => statusEffects.value.filter(s => !negativeTypes.has(s.type)))
const negativeEffects = computed(() => statusEffects.value.filter(s => negativeTypes.has(s.type)))
</script>

<template>
  <div class="player-unit" :class="{ 'player-unit--danger': isDanger, 'player-unit--compact': compact }">
    <!-- HP bar -->
    <div class="player-unit__hp-bar">
      <div class="player-unit__hp-fill" :style="{ width: hpPercent + '%' }"></div>
      <div class="player-unit__hp-overlay">
        <span class="player-unit__hp-name">{{ name }}</span>
        <span class="player-unit__hp-text">{{ hpText }}</span>
      </div>
    </div>

    <div v-if="!compact && (positiveEffects.length || negativeEffects.length)" class="player-unit__status-row">
      <div class="player-unit__buffs">
        <span v-for="(s, si) in positiveEffects" :key="si" class="player-unit__buff" :class="`status-${s.type}`">
          {{ s.name }}<template v-if="s.duration"> {{ Math.ceil(s.duration) }}s</template>
        </span>
      </div>
      <div v-if="!compact && negativeEffects.length" class="player-unit__debuffs">
        <span v-for="(s, si) in negativeEffects" :key="si" class="player-unit__debuff" :class="`status-${s.type}`">
          {{ s.name }}<template v-if="s.duration"> {{ Math.ceil(s.duration) }}s</template>
        </span>
      </div>
    </div>

    <div v-if="player.shield > 0" class="player-unit__shield">
      <span class="player-unit__shield-label">护盾</span>
      <span class="player-unit__shield-value">{{ Math.floor(player.shield) }}</span>
    </div>
  </div>
</template>

<style scoped>
.player-unit {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 6px 14px 8px;
  min-width: 140px;
  position: relative;
}
.player-unit__hp-bar {
  position: relative;
  width: 200px;
  height: 18px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(220, 76, 60, 0.15);
  overflow: hidden;
}
.player-unit__hp-fill {
  position: relative;
  height: 100%;
  border-radius: 3px;
  background: linear-gradient(90deg, #b03020, #dc4c3c);
  transition: width 0.4s ease-out;
}
.player-unit__hp-fill::after {
  content: '';
  position: absolute;
  top: 0; left: 0; right: 0;
  height: 35%;
  background: rgba(255, 255, 255, 0.06);
  border-radius: 3px 3px 0 0;
  pointer-events: none;
}
.player-unit__hp-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 8px;
  font-size: 10px;
  font-weight: 700;
  color: #fff;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.7);
  letter-spacing: 0.03em;
  line-height: 1;
  z-index: 1;
  pointer-events: none;
}
.player-unit__hp-name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 50%;
}
.player-unit__hp-text {
  flex-shrink: 0;
}
.player-unit__shield {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 3px;
  font-size: 10px;
  line-height: 1.4;
  background: rgba(96,165,250,0.15);
  border: 1px solid rgba(96,165,250,0.25);
  align-self: flex-start;
}
.player-unit__shield-label { color: #60a5fa; }
.player-unit__shield-value { color: #60a5fa; font-weight: 600; }
.player-unit__status-row { display: flex; align-items: center; justify-content: space-between; width: 100%; gap: 8px; }
.player-unit__buffs { display: flex; gap: 4px; flex-wrap: wrap; justify-content: flex-start; flex: 1; }
.player-unit__debuffs { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; justify-content: flex-end; flex: 1; }
.player-unit__debuff {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 1px 6px;
  border-radius: 3px;
  font-size: 10px;
  line-height: 1.4;
  cursor: default;
  border: 1px solid rgba(255,255,255,0.08);
}
.player-unit__debuff.status-burn { background: rgba(212, 165, 116, 0.2); border-color: rgba(212, 165, 116, 0.35); color: #d4a574; }
.player-unit__debuff.status-heal_block { background: rgba(180,180,180,0.15); border-color: rgba(180,180,180,0.25); color: #bbb; }
.player-unit__buff {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 10px;
  line-height: 1.3;
  background: rgba(110, 231, 183, 0.04);
  border: 1px solid rgba(110, 231, 183, 0.06);
  cursor: default;
  color: #6ee7b7;
}
</style>
