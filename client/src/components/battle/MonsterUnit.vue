<script setup lang="ts">
import { computed } from 'vue'
import { qualityTextStyle } from '../../utils/constants'

const props = defineProps<{
  monster: any
  index: number
  isDead?: boolean
  hideHpBar?: boolean
  hideSkills?: boolean
}>()

const hpPercent = computed(() => {
  if (!props.monster || props.monster.maxHp <= 0) return 0
  return Math.min(100, Math.max(0, (props.monster.hp / props.monster.maxHp) * 100))
})
const hpText = computed(() => `${Math.max(0, Math.floor(props.monster.hp))} / ${props.monster.maxHp}`)

const negativeTypes = new Set(['burn', 'heal_block', 'poison', 'weakness', 'slow', 'curse', 'vulnerability'])

const statusEffects = computed(() => {
  const m = props.monster
  const effects: { type: string; name: string; value?: number; duration?: number }[] = []
  if (m.burnRemaining > 0) effects.push({ type: 'burn', name: '灼烧', duration: m.burnRemaining })
  if (m.shield > 0) effects.push({ type: 'shield', name: '护盾', value: Math.floor(m.shield) })
  if (m.healBlocked) effects.push({ type: 'heal_block', name: '禁疗' })
  // Player 玄冰天诀 debuffs on monster
  if (m.debuffRemaining && m.debuffRemaining > 0) {
    if (m.slowPct > 0) effects.push({ type: 'slow', name: '寒蚀·减速', duration: m.debuffRemaining })
    if (m.vulnerabilityPct > 0) effects.push({ type: 'vulnerability', name: '寒蚀·易伤', duration: m.debuffRemaining })
  }
  return effects
})

const positiveEffects = computed(() => statusEffects.value.filter(s => !negativeTypes.has(s.type)))
const negativeEffects = computed(() => statusEffects.value.filter(s => negativeTypes.has(s.type)))
</script>

<template>
  <div class="monster-unit" :class="{ 'monster-unit--dead': isDead }">
    <div class="monster-unit__header">
      <div v-if="!isDead && positiveEffects.length" class="monster-unit__buffs monster-unit__buffs--left">
        <span v-for="(s, si) in positiveEffects" :key="si" class="monster-unit__status" :class="`status-${s.type}`">
          {{ s.name }}<template v-if="s.duration"> {{ Math.ceil(s.duration) }}s</template><template v-else-if="s.value"> {{ s.value }}</template>
        </span>
      </div>
      <div v-if="!isDead && negativeEffects.length" class="monster-unit__buffs monster-unit__buffs--right">
        <span v-for="(s, si) in negativeEffects" :key="si" class="monster-unit__status" :class="`status-${s.type}`">
          {{ s.name }}<template v-if="s.duration"> {{ Math.ceil(s.duration) }}s</template><template v-else-if="s.value"> {{ s.value }}</template>
        </span>
      </div>
    </div>

    <!-- HP bar with name + hp text -->
    <div v-if="!hideHpBar" class="monster-unit__hp-bar">
      <div class="monster-unit__hp-fill" :style="{ width: hpPercent + '%' }"></div>
      <div class="monster-unit__hp-overlay">
        <span class="monster-unit__hp-name">{{ monster.name }}</span>
        <span class="monster-unit__hp-text">{{ hpText }}</span>
      </div>
    </div>

    <div v-if="!isDead && monster.passives?.length && !hideSkills" class="monster-unit__passives">
      <span v-for="(ps, psi) in monster.passives" :key="psi" class="monster-unit__passive" :style="qualityTextStyle(ps.rarity)">
        {{ ps.name }}
      </span>
    </div>
    <div v-if="!isDead && monster.activeSkills?.length && !hideSkills" class="monster-unit__skills">
      <span v-for="(as, asi) in monster.activeSkills" :key="asi"
            class="monster-unit__skill"
            :class="{ 'skill-ready': as.remainingCooldown <= 0, 'skill-cd': as.remainingCooldown > 0 }"
            :style="qualityTextStyle(as.rarity)">
        {{ as.name }}<template v-if="as.remainingCooldown > 0"> ({{ Math.ceil(as.remainingCooldown) }})</template>
      </span>
    </div>
  </div>
</template>

<style scoped>
.monster-unit {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  transition: all 0.5s ease;
  padding: 6px 14px 8px;
  min-width: 140px;
}
.monster-unit--dead {
  opacity: 0.2;
}
.monster-unit__hp-bar {
  position: relative;
  width: 200px;
  height: 18px;
  border-radius: 3px;
  background: rgba(var(--color-overlay-rgb), 0.04);
  border: 1px solid rgba(220, 76, 60, 0.15);
  overflow: hidden;
}
.monster-unit__hp-fill {
  position: relative;
  height: 100%;
  border-radius: 3px;
  background: linear-gradient(90deg, #b03020, #dc4c3c);
  transition: width 0.4s ease-out;
}
.monster-unit__hp-fill::after {
  content: '';
  position: absolute;
  top: 0; left: 0; right: 0;
  height: 35%;
  background: rgba(var(--color-overlay-rgb), 0.06);
  border-radius: 3px 3px 0 0;
  pointer-events: none;
}
.monster-unit__hp-overlay {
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
.monster-unit__hp-name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 50%;
}
.monster-unit__hp-text {
  flex-shrink: 0;
}
.monster-unit__header { position: relative; display: flex; justify-content: center; align-items: center; width: 100%; min-height: 20px; }
.monster-unit__buffs { display: flex; gap: 4px; }
.monster-unit__buffs--left { position: absolute; left: 0; }
.monster-unit__buffs--right { position: absolute; right: 0; }
.monster-unit__status {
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
.status-burn { background: rgba(212, 165, 116, 0.15); border-color: rgba(212, 165, 116, 0.25); color: #d4a574; }
.status-shield { background: rgba(96,165,250,0.15); border-color: rgba(96,165,250,0.25); color: #60a5fa; }
.status-heal_block { background: rgba(180,180,180,0.12); border-color: rgba(180,180,180,0.2); color: #aaa; }
.status-slow { background: rgba(148,163,184,0.15); border-color: rgba(148,163,184,0.25); color: #94a3b8; }
.status-vulnerability { background: rgba(251,146,60,0.15); border-color: rgba(251,146,60,0.25); color: #fb923c; }
.monster-unit__skills { display: flex; gap: 3px; flex-wrap: wrap; justify-content: center; margin-top: 2px; }
.monster-unit__skill {
  font-size: 9px; padding: 1px 5px; border-radius: 3px;
  border: var(--border-section-strong);
}
.monster-unit__skill.skill-ready { background: rgba(192,132,252,0.08); border-color: rgba(192,132,252,0.15); }
.monster-unit__skill.skill-cd { background: var(--bg-section); border-color: rgba(var(--color-overlay-rgb), 0.04); }
.monster-unit__passives { display: flex; gap: 3px; flex-wrap: wrap; justify-content: center; margin-top: 2px; }
.monster-unit__passive {
  font-size: 9px; padding: 1px 6px; border-radius: 3px;
  background: rgba(110,231,183,0.06); border: 1px solid rgba(110,231,183,0.1);
  letter-spacing: 0.03em;
}
</style>
