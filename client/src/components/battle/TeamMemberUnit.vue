<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  member: any
  index: number
  isLeader?: boolean
  compact?: boolean
}>()

const hpPercent = computed(() => {
  if (!props.member || props.member.maxHp <= 0) return 0
  return Math.min(100, Math.max(0, (props.member.hp / props.member.maxHp) * 100))
})
const hpText = computed(() => `${Math.max(0, Math.floor(props.member.hp))} / ${props.member.maxHp}`)
const isDead = computed(() => !props.member.isAlive)

const displayName = computed(() => {
  if (props.member.name.length > 6) return props.member.name.slice(0, 4) + '..'
  return props.member.name
})

const negativeTypes = new Set(['burn', 'heal_block', 'poison', 'weakness', 'slow', 'curse', 'vulnerability', 'hp_cost'])

const statusEffects = computed(() => {
  const effects: { type: string; name: string; value?: number; duration?: number }[] = []
  if (props.member.shield > 0) effects.push({ type: 'shield', name: '护盾', value: Math.floor(props.member.shield) })
  if (props.member.monsterBurnRemaining > 0) effects.push({ type: 'burn', name: '灼烧', duration: props.member.monsterBurnRemaining })
  if (props.member.healBlocked) effects.push({ type: 'heal_block', name: '禁疗' })
  // Monster 玄冰天诀 debuffs on player
  if (props.member.monsterDebuffRemaining && props.member.monsterDebuffRemaining > 0) {
    if (props.member.monsterSlowPct > 0) effects.push({ type: 'slow', name: '寒蚀·减速', duration: props.member.monsterDebuffRemaining })
    if (props.member.monsterVulnPct > 0) effects.push({ type: 'vulnerability', name: '寒蚀·易伤', duration: props.member.monsterDebuffRemaining })
  }
  if (props.member.buffs) {
    for (const b of props.member.buffs) {
      if (b.type === 'attackBoost') effects.push({ type: 'attack_boost', name: b.name })
      if (b.type === 'regen') effects.push({ type: 'regen', name: b.name })
      if (b.type === 'speedBoost') effects.push({ type: 'speed_boost', name: b.name })
      if (b.type === 'hpCost') effects.push({ type: 'hp_cost', name: b.name })
    }
  }
  return effects
})

const positiveEffects = computed(() => statusEffects.value.filter(s => !negativeTypes.has(s.type)))
const negativeEffects = computed(() => statusEffects.value.filter(s => negativeTypes.has(s.type)))
</script>

<template>
  <div class="team-member-unit" :class="{ 'team-member-unit--dead': isDead, 'team-member-unit--compact': compact }">
    <!-- HP bar -->
    <div class="team-member-unit__hp-bar">
      <div class="team-member-unit__hp-fill" :style="{ width: isDead ? 0 : hpPercent + '%' }"></div>
      <div class="team-member-unit__hp-overlay">
        <span class="team-member-unit__hp-name">{{ displayName }}</span>
        <span class="team-member-unit__hp-text">{{ hpText }}</span>
      </div>
    </div>

    <div class="team-member-unit__header">
      <div v-if="!isDead && positiveEffects.length" class="team-member-unit__buffs team-member-unit__buffs--left">
        <span v-for="(s, si) in positiveEffects" :key="si" class="team-member-unit__status" :class="`status-${s.type}`">
          {{ s.name }}<template v-if="s.duration"> {{ Math.ceil(s.duration) }}s</template><template v-else-if="s.value"> {{ s.value }}</template>
        </span>
      </div>
      <span v-if="isDead" class="team-member-unit__dead-tag">阵亡</span>
      <div v-if="!isDead && negativeEffects.length" class="team-member-unit__buffs team-member-unit__buffs--right">
        <span v-for="(s, si) in negativeEffects" :key="si" class="team-member-unit__status" :class="`status-${s.type}`">
          {{ s.name }}<template v-if="s.duration"> {{ Math.ceil(s.duration) }}s</template><template v-else-if="s.value"> {{ s.value }}</template>
        </span>
      </div>
    </div>

  </div>
</template>

<style scoped>
.team-member-unit {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 6px 14px 8px;
  min-width: 130px;
}
.team-member-unit--dead {
  opacity: 0.35;
}
.team-member-unit--compact {
  padding: 4px 10px 6px;
  gap: 2px;
}
.team-member-unit__hp-bar {
  position: relative;
  width: 200px;
  height: 18px;
  border-radius: 3px;
  background: rgba(var(--color-overlay-rgb), 0.04);
  border: 1px solid rgba(220, 76, 60, 0.15);
  overflow: hidden;
}
.team-member-unit__hp-fill {
  position: relative;
  height: 100%;
  border-radius: 3px;
  background: linear-gradient(90deg, #b03020, #dc4c3c);
  transition: width 0.4s ease-out;
}
.team-member-unit__hp-fill::after {
  content: '';
  position: absolute;
  top: 0; left: 0; right: 0;
  height: 35%;
  background: rgba(var(--color-overlay-rgb), 0.06);
  border-radius: 3px 3px 0 0;
  pointer-events: none;
}
.team-member-unit__hp-overlay {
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
.team-member-unit__hp-name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 50%;
}
.team-member-unit__hp-text {
  flex-shrink: 0;
}
.team-member-unit__header { position: relative; display: flex; justify-content: center; align-items: center; width: 100%; min-height: 18px; }
.team-member-unit__buffs { display: flex; gap: 4px; flex-wrap: wrap; }
.team-member-unit__buffs--left { position: absolute; left: 0; }
.team-member-unit__buffs--right { position: absolute; right: 0; }
.team-member-unit__leader {
  font-size: 9px;
  font-weight: 800;
  color: #d4a574;
}
.team-member-unit__dead-tag { font-size: 9px; color: rgba(var(--color-overlay-rgb), 0.3); }
.team-member-unit__status {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 1px 6px;
  border-radius: 3px;
  font-size: 10px;
  line-height: 1.4;
  cursor: default;
  border: 1px solid var(--border-subtle-3);
}
.status-shield { background: rgba(96,165,250,0.15); border-color: rgba(96,165,250,0.25); color: #60a5fa; }
.status-burn { background: rgba(212, 165, 116, 0.15); border-color: rgba(212, 165, 116, 0.25); color: #d4a574; }
.status-heal_block { background: rgba(180,180,180,0.12); border-color: rgba(180,180,180,0.2); color: #aaa; }
.status-attack_boost { background: rgba(212, 165, 116, 0.12); border-color: rgba(212, 165, 116, 0.2); color: #d4a574; }
.status-speed_boost { background: rgba(110, 231, 183, 0.12); border-color: rgba(110, 231, 183, 0.2); color: #6ee7b7; }
.status-regen { background: rgba(110, 231, 183, 0.15); border-color: rgba(110, 231, 183, 0.25); color: #6ee7b7; }
.status-slow { background: rgba(148,163,184,0.15); border-color: rgba(148,163,184,0.25); color: #94a3b8; }
.status-vulnerability { background: rgba(251,146,60,0.15); border-color: rgba(251,146,60,0.25); color: #fb923c; }
.status-hp_cost { background: rgba(220,76,60,0.15); border-color: rgba(220,76,60,0.25); color: #dc4c3c; }
</style>
