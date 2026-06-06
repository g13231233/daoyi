<script setup lang="ts">
import { qualityTextStyle } from '../../utils/constants'

const props = defineProps<{
  skills: any[]
  passiveSkills: any[]
  autoBattle: boolean
  battleActive: boolean
  battleResult: any
  hideControls?: boolean
  stackPassives?: boolean
}>()

const emit = defineEmits<{
  skillClick: [index: number]
  retreat: []
}>()

function isSkillReady(sk: any) {
  return (sk.remainingCooldown || 0) <= 0 && props.battleActive && !props.battleResult
}
</script>

<template>
  <div class="skill-bar">
    <!-- Skills row -->
    <div class="skill-bar__skills-row">
      <template v-if="skills.length || passiveSkills.length">
        <button v-for="(sk, i) in skills" :key="i"
                class="skill-btn"
                :class="{ 'skill-btn--ready': isSkillReady(sk), 'skill-btn--cd': !isSkillReady(sk) }"
                :disabled="!battleActive || !!battleResult || (sk.remainingCooldown || 0) > 0"
                @click="emit('skillClick', i)">
          <span class="skill-btn__name" :style="qualityTextStyle(sk.rarity)">{{ sk.name }}</span>
          <span v-if="(sk.remainingCooldown || 0) > 0" class="skill-btn__cd">{{ Math.ceil(sk.remainingCooldown) }}s</span>
        </button>
      </template>
      <span v-else class="skill-bar__empty-text">{{ skills.length === 0 && passiveSkills.length > 0 ? '仅装备被动功法' : '未装备任何功法' }}</span>

      <!-- Passive skills inline (default) -->
      <div v-if="passiveSkills.length && !stackPassives" class="skill-bar__passives">
        <span v-for="(ps, i) in passiveSkills" :key="i" class="skill-bar__passive-tag" :style="qualityTextStyle(ps.rarity)">
          {{ ps.name }}
        </span>
      </div>
    </div>

    <!-- Passive skills stacked below (for tower layout) -->
    <div v-if="passiveSkills.length && stackPassives" class="skill-bar__passives-row">
      <span v-for="(ps, i) in passiveSkills" :key="i" class="skill-bar__passive-tag" :style="qualityTextStyle(ps.rarity)">
        {{ ps.name }}
      </span>
    </div>

    <!-- Controls row -->
    <div v-if="!hideControls" class="skill-bar__controls">
      <button v-if="battleActive && !battleResult" class="skill-bar__retreat-btn" @click="emit('retreat')">
        撤退
      </button>
    </div>
  </div>
</template>

<style scoped>
.skill-bar {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 16px;
  background: var(--bg-modal-content);
  border: var(--border-section);
  border-radius: 0.5rem;
}

.skill-bar__skills-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  flex-wrap: nowrap;
  overflow-x: auto;
  padding: 2px 0;
}
.skill-bar__skills-row::-webkit-scrollbar { height: 2px; }
.skill-bar__skills-row::-webkit-scrollbar-thumb { background: rgba(212, 165, 116, 0.1); border-radius: 0; }

.skill-bar__empty-text {
  font-size: 12px;
  color: rgba(212, 165, 116, 0.35);
  font-family: "Noto Serif SC", "Source Han Serif SC", serif;
  letter-spacing: 0.08em;
  padding: 6px 0;
  user-select: none;
}

.skill-btn {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 16px;
  height: 34px;
  border-radius: 6px;
  border: var(--border-section-strong);
  background: var(--bg-section);
  cursor: pointer;
  transition: all 0.2s ease;
  font-family: inherit;
  white-space: nowrap;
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
  font-size: 12px;
  font-weight: 600;
  font-family: "Noto Serif SC", "Source Han Serif SC", serif;
  letter-spacing: 0.05em;
}
.skill-btn__cd {
  font-size: 10px;
  font-weight: 700;
  color: rgba(212, 165, 116, 0.5);
}

.skill-bar__passives {
  display: flex;
  gap: 4px;
  flex-wrap: nowrap;
  overflow-x: auto;
  margin-left: 4px;
  padding-left: 10px;
  border-left: 1px solid rgba(var(--color-overlay-rgb), 0.04);
}
.skill-bar__passives::-webkit-scrollbar { height: 2px; }
.skill-bar__passives::-webkit-scrollbar-thumb { background: rgba(212, 165, 116, 0.1); }
.skill-bar__passive-tag {
  flex-shrink: 0;
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 4px;
  background: var(--bg-section);
  border: 1px solid rgba(110,231,183,0.04);
  white-space: nowrap;
}

.skill-bar__passives-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  flex-wrap: wrap;
}
.skill-bar__passives-row .skill-bar__passive-tag {
  flex-shrink: 0;
  font-size: 11px;
  padding: 3px 10px;
  border-radius: 4px;
  background: var(--bg-section);
  border: 1px solid rgba(110,231,183,0.06);
  white-space: nowrap;
  font-family: "Noto Serif SC", "Source Han Serif SC", serif;
  letter-spacing: 0.04em;
}

.skill-bar__controls {
  display: flex;
  justify-content: center;
  gap: 10px;
  padding-top: 6px;
  border-top: 1px solid rgba(var(--color-overlay-rgb), 0.04);
}

.skill-bar__retreat-btn {
  padding: 6px 20px;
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
}
.skill-bar__retreat-btn:hover {
  background: rgba(220, 76, 60, 0.15);
  border-color: rgba(220, 76, 60, 0.25);
}
</style>
