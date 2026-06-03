<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useCharacterStore } from '../stores/character'
import { useUiStore } from '../stores/ui'
import {
  heavenBossStartBattle, heavenBossBattleTick, heavenBossFinishBattle,
  getHeavenBossRanking,
} from '../services/gameApi'

import MonsterUnit from '../components/battle/MonsterUnit.vue'
import PlayerUnit from '../components/battle/PlayerUnit.vue'
import SkillBar from '../components/battle/SkillBar.vue'
import { ITEM_QUALITIES, QUALITY_HEX, getEquipImage } from '../utils/constants'
import { useNameEffect } from '../composables/useNameEffect'

function formatHp(val: number): string {
  if (!val) return '0'
  if (val >= 1000000) return (val / 10000).toFixed(0) + '万'
  if (val >= 10000) return (val / 10000).toFixed(1) + '万'
  return val.toLocaleString()
}


const autoBattle = ref(true)

const router = useRouter()
const characterStore = useCharacterStore()
const ui = useUiStore()
const { effectClass, effectOn } = useNameEffect()

const loading = ref(true)
const battleActive = ref(false)
const player = ref<any>(null)
const boss = ref<any>(null)
const skills = ref<any[]>([])
const passiveSkills = ref<any[]>([])
const battleResult = ref<any>(null)
const killStolen = ref(false)
const pendingSkillIndex = ref<number | undefined>(undefined)

const showRanking = ref(false)
const wbRankings = ref<any[]>([])
const wbTotal = ref(0)
const loadingRanking = ref(false)

async function fetchRanking() {
  if (loadingRanking.value) return
  loadingRanking.value = true
  try {
    const r: any = await getHeavenBossRanking()
    if (r.code === 0 && r.data) {
      wbRankings.value = r.data.rankings || []
      wbTotal.value = r.data.totalPlayers || 0
    } else {
      wbRankings.value = []
      wbTotal.value = 0
    }
  } catch {
    wbRankings.value = []
    wbTotal.value = 0
  } finally {
    loadingRanking.value = false
  }
}

const playerName = computed(() => characterStore.character?.name || '道友')

const battleState = computed(() => {
  if (battleResult.value) return battleResult.value.victory ? '通关' : '败阵'
  if (battleActive.value) return '战斗中'
  return '待战'
})

// Float system
const activeFloats = ref<any[]>([])
let floatId = 0

function addFloat(text: string, type: string, target: 'player' | 'monster', targetIdx: number = 0) {
  const id = ++floatId
  const sameTarget = activeFloats.value.filter((f: any) => f.target === target && f.targetIdx === targetIdx)
  const offsets = [-80, 80, -50, 50, -25, 25, -105, 105, 0]
  const xOffset = offsets[sameTarget.length % offsets.length]
  activeFloats.value.push({ id, text, type, target, targetIdx, xOffset })
  setTimeout(() => {
    activeFloats.value = activeFloats.value.filter((f: any) => f.id !== id)
  }, 1200)
}

function processDamageFloats(dns: any[]) {
  for (const dn of dns) {
    if (dn.isDodge) {
      if (dn.type === 'player_attack') {
        addFloat('闪避', 'dodge', 'monster', 0)
      } else {
        addFloat('闪避', 'dodge', 'player', 0)
      }
      continue
    }
    // Status text (value=0 with label): 禁疗!, 灼烧, 寒蚀!, 木灵 等
    if (dn.value <= 0 && dn.label) {
      const tgt: 'player' | 'monster' = dn.target === -1 ? 'player' : 'monster'
      const st = dn.type === 'regen' ? 'heal' : dn.type
      addFloat(dn.label, st, tgt, 0)
      continue
    }
    if (dn.value <= 0) continue

    if (dn.type === 'player_attack') {
      if (dn.isCrit) {
        addFloat(`暴击 ${dn.value}`, 'crit', 'monster', 0)
      } else {
        addFloat(`${dn.value}`, 'player_attack', 'monster', 0)
      }
    } else if (dn.type === 'monster_attack' && dn.value > 0) {
      const prefix = dn.label ? `${dn.label} ` : ''
      if (dn.isCrit) {
        addFloat(`${prefix}暴击 ${dn.value}`, 'crit', 'player', 0)
      } else {
        addFloat(`${prefix}${dn.value}`, 'monster_attack', 'player', 0)
      }
    } else if (dn.type === 'skill' && dn.value > 0) {
      addFloat(`${dn.label || ''} ${dn.value}`.trim(), 'skill', 'monster', 0)
    } else if (dn.type === 'burn' && dn.value > 0) {
      const t = dn.target === -1 ? 'player' : 'monster'
      addFloat(`${dn.label || ''} ${dn.value}`.trim(), 'burn', t, 0)
    } else if (dn.type === 'regen' && dn.value > 0) {
      const t = dn.target === -1 ? 'player' : 'monster'
      addFloat(`${dn.label || ''} ${dn.value}`.trim(), 'heal', t, 0)
    } else if (dn.type === 'shield' && dn.value > 0) {
      const t = dn.target === -1 ? 'player' : 'monster'
      addFloat(`${dn.label || ''} ${dn.value}`.trim(), 'shield', t, 0)
    } else if (dn.type === 'passive') {
      const t = dn.target === -1 ? 'player' : 'monster'
      addFloat(`${dn.label || ''} ${dn.value}`.trim(), 'passive', t, 0)
    }
  }
}

function floatsForMonster(idx: number) {
  return activeFloats.value.filter((f: any) => f.target === 'monster' && f.targetIdx === idx)
}

function playerFloatsFn() {
  return activeFloats.value.filter((f: any) => f.target === 'player')
}

let _timer: any = null

onMounted(async () => {
  loading.value = true
  try {
    const r: any = await heavenBossStartBattle()
    if (r.code !== 0) {
      ui.showToast(r.message || '挑战失败', 'error')
      router.push('/map?tab=heaven')
      return
    }
    player.value = r.data.player
    boss.value = r.data.boss
    skills.value = r.data.skills || []
    passiveSkills.value = r.data.passiveSkills || []
    battleActive.value = true
    loading.value = false
    tickLoop()
  } catch (e: any) {
    const msg = e?.message || '启动战斗失败'
    ui.showToast(msg, 'error')
    router.push('/map?tab=heaven')
  }
})

onUnmounted(() => {
  if (_timer) { clearTimeout(_timer); _timer = null }
})

async function tickLoop() {
  if (!battleActive.value || !player.value) return
  if (player.value.hp <= 0) return endBattle(false, false)

  try {
    let skillIdx = pendingSkillIndex.value
    pendingSkillIndex.value = undefined

    // Auto-cast: pick first skill off cooldown
    if (autoBattle.value && skillIdx === undefined) {
      const ready = skills.value.findIndex((s: any) => (s.remainingCooldown || 0) <= 0)
      if (ready >= 0) skillIdx = ready
    }

    const r: any = await heavenBossBattleTick(skillIdx)
    if (r.code !== 0) return
    const tick = r.data
    player.value = tick.player
    boss.value = tick.boss
    processDamageFloats(tick.damageNumbers || [])

    // Boss was killed by someone else
    if (tick.killStolen) {
      killStolen.value = true
      return endBattle(false, true)
    }

    // Boss killed by this player
    if (tick.finished && boss.value && boss.value.hp <= 0) {
      return endBattle(true, false)
    }

    if (tick.skillCooldowns) {
      const updated = [...skills.value]
      for (const sc of tick.skillCooldowns) {
        if (updated[sc.index]) {
          updated[sc.index] = { ...updated[sc.index], remainingCooldown: sc.remaining }
        }
      }
      skills.value = updated
    }

    if (tick.finished) {
      return endBattle(tick.victory, false)
    }

    const speed = player.value?.speed || 1
    const delay = Math.max(200, Math.floor(800 / speed))
    _timer = setTimeout(tickLoop, delay)
  } catch (e) {
    console.error('Heaven boss tick error:', e)
  }
}

async function endBattle(victory: boolean, stolen: boolean) {
  battleActive.value = false
  if (_timer) { clearTimeout(_timer); _timer = null }
  try {
    const r: any = await heavenBossFinishBattle(victory)
    if (r.code === 0) {
      // If rewards were claimed (new ranking system), show victory even if not the killer
      const hasRewards = r.data?.rewards?.exp > 0 || r.data?.rewards?.spiritStones > 0 || r.data?.rewards?.items?.length > 0
      if (hasRewards) {
        killStolen.value = false
        battleResult.value = { victory: true, ...r.data }
      } else {
        battleResult.value = { victory: victory && !(r.data?.killStolen), ...r.data }
        if (r.data?.killStolen) killStolen.value = true
      }
      if (victory && !r.data?.killStolen) {
        await characterStore.fetchCharacter()
      }
    }
  } catch (e: any) {
    ui.showToast(e?.message || '结算失败', 'error')
  }
}

function castSkill(index: number) {
  if (!battleActive.value || battleResult.value) return
  const skill = skills.value[index]
  if (!skill || (skill.remainingCooldown || 0) > 0) return
  pendingSkillIndex.value = index
}

function itemQuality(item: any): string | undefined {
  return item.quality || ITEM_QUALITIES[item.name]
}

function itemColor(quality?: string): string {
  return quality ? (QUALITY_HEX[quality] || '#d1d5db') : '#d1d5db'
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

function handleGoBack() {
  router.push('/map?tab=heaven')
}

function handleRestart() {
  window.location.href = '/heaven-boss-battle'
}
</script>

<template>
  <div class="boss-wrapper">
    <div class="boss-container">
      <!-- Loading -->
      <div v-if="loading" class="flex items-center justify-center py-24">
        <div class="flex flex-col items-center gap-3">
          <div class="w-7 h-7 rounded-full border-2 border-gold-400/30 border-t-gold-400 animate-spin"></div>
          <span class="text-depth-400 text-sm">进入仙界战场...</span>
        </div>
      </div>

      <template v-else>
        <!-- ===== TopBar ===== -->
        <div class="boss-topbar">
          <div class="boss-topbar__left">
            <span class="boss-topbar__status" :class="'status--' + battleState">
              <span v-if="battleState === '战斗中'" class="boss-topbar__pulse"></span>
              {{ battleState }}
            </span>
            <h1 class="boss-topbar__title">仙界·首领</h1>
          </div>

          <div class="boss-topbar__center"></div>

          <div class="boss-topbar__right">
            <button v-if="battleActive" class="rank-toggle" @click="fetchRanking(); showRanking = true">伤害排行</button>
            <button v-if="battleActive"
                    class="auto-toggle"
                    :class="{ 'auto-toggle--on': autoBattle }"
                    @click="autoBattle = !autoBattle">
              {{ autoBattle ? '自动' : '手动' }}
            </button>
          </div>
        </div>

        <!-- ===== Arena ===== -->
        <div class="boss-arena">
<div class="boss-arena__monsters">
            <template v-if="boss">
              <div class="entity-cell">
                <MonsterUnit :monster="boss" :index="0" :is-dead="boss.hp <= 0" />
                <div class="entity-floats">
                  <div v-for="f in floatsForMonster(0)" :key="f.id"
                       class="float-num" :class="'fn-' + f.type"
                       :style="{ '--x': f.xOffset + 'px' }">
                    {{ f.text }}
                  </div>
                </div>
              </div>
            </template>
          </div>

          <!-- VS divider -->
          <div class="boss-arena__vs">
            <span class="boss-arena__vs-line"></span>
            <span class="boss-arena__vs-badge">鏖战</span>
            <span class="boss-arena__vs-line"></span>
          </div>

          <!-- Player -->
          <div class="boss-arena__player-area">
            <div class="entity-cell">
              <PlayerUnit v-if="player" :player="player" :name="playerName" />
              <div class="entity-floats">
                <div v-for="f in playerFloatsFn()" :key="f.id"
                     class="float-num" :class="'fn-' + f.type"
                     :style="{ '--x': f.xOffset + 'px' }">
                  {{ f.text }}
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- ===== SkillBar ===== -->
        <SkillBar v-if="battleActive"
                  :skills="skills" :passive-skills="passiveSkills"
                  :auto-battle="false" :battle-active="battleActive"
                  :battle-result="battleResult" hide-controls stack-passives
                  @skill-click="castSkill" />

        <!-- ===== Ranking Modal ===== -->
        <Teleport to="body">
          <div v-if="showRanking" class="fixed inset-0 z-50 flex items-center justify-center p-4" style="background: var(--bg-modal-overlay)" @click.self="showRanking = false">
            <div class="ranking-modal">
              <div class="ranking-modal__header">
                <span class="ranking-modal__title">世界首领·伤害排行</span>
                <span class="ranking-modal__total" v-if="wbTotal">{{ wbTotal }} 人参与</span>
              </div>
              <div class="ink-divider my-3"></div>
              <div v-if="loadingRanking" class="ranking-modal__empty">加载中...</div>
              <div v-else-if="!wbRankings.length" class="ranking-modal__empty">暂无排行数据</div>
              <div v-else class="ranking-modal__list">
                <div v-for="(r, i) in wbRankings.slice(0, 10)" :key="r.characterId"
                     class="ranking-row" :class="{ 'is-self': r.characterId === characterStore.character?.characterId }">
                  <span class="ranking-row__rank">
                    <template v-if="i === 0">🥇</template>
                    <template v-else-if="i === 1">🥈</template>
                    <template v-else-if="i === 2">🥉</template>
                    <template v-else>{{ i + 1 }}</template>
                  </span>
                  <span :class="['ranking-row__name', r.nameEffect ? 'name-effect--' + r.nameEffect : '']">{{ r.name }}</span>
                  <span class="ranking-row__dmg">{{ formatHp(r.totalDamage) }} 伤害</span>
                </div>
              </div>
              <div class="ink-divider my-3"></div>
              <button class="ranking-modal__close" @click="showRanking = false">关闭</button>
            </div>
          </div>
        </Teleport>

        <!-- ===== Result Modal ===== -->
        <div v-if="battleResult" class="boss-result-overlay">
          <div class="boss-result" :class="battleResult.victory && !killStolen ? 'boss-result--victory' : 'boss-result--defeat'">
            <div class="boss-result__inner">
              <!-- Stolen kill (boss killed by someone else) -->
              <template v-if="killStolen">
                <div class="boss-result__icon icon-defeat">殁</div>
                <h2 class="boss-result__title title-defeat">首领已被他人讨伐</h2>
                <div class="ink-divider my-4"></div>
                <div class="boss-result__defeat-text">
                  来迟一步，首领已被其他道友斩于剑下
                </div>
              </template>

              <!-- Normal victory / participation rewards -->
              <template v-else-if="battleResult.victory">
                <div class="boss-result__icon icon-victory">胜</div>
                <h2 class="boss-result__title title-victory">成功讨伐</h2>
                <div class="flex items-center justify-center gap-2 mt-1">
                  <span class="text-[11px] px-2 py-0.5 rounded font-medium"
                        :class="battleResult.lastHit ? 'text-crimson-400' : 'text-depth-400'"
                        :style="battleResult.lastHit ? { background: 'rgba(220,76,60,0.08)', border: '1px solid rgba(220,76,60,0.12)' } : { background: 'rgba(var(--color-overlay-rgb), 0.03)', border: '1px solid rgba(var(--color-overlay-rgb), 0.06)' }">
                    <template v-if="battleResult.lastHit">✦ 最后一击</template>
                    <template v-else>排行 #{{ battleResult.rewards?.rank || '-' }}</template>
                  </span>
                </div>
                <div class="ink-divider my-4"></div>
                <div v-if="battleResult.rewards" class="boss-result__rewards">
                  <div class="boss-result__reward-row">
                    <span class="boss-result__reward-label">修为</span>
                    <span class="boss-result__reward-value--exp">+{{ (battleResult.rewards.exp || 0).toLocaleString() }}</span>
                  </div>
                  <div v-if="battleResult.rewards.spiritStones > 0" class="boss-result__reward-row">
                    <span class="boss-result__reward-label">灵石</span>
                    <span class="boss-result__reward-value--gold">+{{ (battleResult.rewards.spiritStones || 0).toLocaleString() }}</span>
                  </div>
                  <div v-if="battleResult.rewards.items?.length" class="boss-result__drops">
                    <div class="boss-result__drops-title">
                      <span class="boss-result__drops-line"></span>
                      <span>掉落物品</span>
                      <span class="boss-result__drops-line"></span>
                    </div>
                    <div class="boss-result__drop-grid">
                      <div v-for="(item, i) in battleResult.rewards.items" :key="i" class="boss-result__drop-card">
                        <div class="boss-result__drop-icon" :style="dropIconStyle(item)"></div>
                        <span class="boss-result__drop-name" :style="{ color: itemColor(itemQuality(item)) }">{{ item.name }}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </template>

              <!-- Defeat (player died) -->
              <template v-else>
                <div class="boss-result__icon icon-defeat">败</div>
                <h2 class="boss-result__title title-defeat">挑战失败</h2>
                <div class="ink-divider my-4"></div>
                <div class="boss-result__defeat-text">
                  修为尚浅，继续修炼再来挑战！
                </div>
              </template>

              <div class="boss-result__actions">
                <button @click="handleGoBack"
                        class="boss-btn boss-btn--secondary">
                  返回仙界
                </button>
              </div>
            </div>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.boss-wrapper {
  max-width: 640px;
  margin: 0 auto;
  padding: 12px 12px 24px;
}

/* ===== TopBar ===== */
.boss-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  background: var(--bg-modal-content);
  border: 1px solid rgba(212, 165, 116, 0.08);
  border-radius: 0.5rem;
  gap: 8px;
}
.boss-topbar__left { display: flex; align-items: center; gap: 10px; }
.boss-topbar__center { display: flex; align-items: center; }
.boss-topbar__right { display: flex; align-items: center; gap: 10px; }

.boss-topbar__status {
  display: flex; align-items: center; gap: 6px;
  font-size: 10px; padding: 3px 8px;
  border-radius: 999px; font-weight: 500;
}
.boss-topbar__status.status--待战 {
  background: rgba(var(--color-overlay-rgb), 0.03);
  border: var(--border-section-strong);
  color: rgba(var(--color-overlay-rgb), 0.4);
}
.boss-topbar__status.status--战斗中 {
  background: rgba(110,231,183,0.1);
  border: 1px solid rgba(110,231,183,0.15);
  color: #6ee7b7;
}
.boss-topbar__status.status--通关 {
  background: rgba(110,231,183,0.1);
  border: 1px solid rgba(110,231,183,0.15);
  color: #6ee7b7;
}
.boss-topbar__status.status--败阵 {
  background: rgba(220,76,60,0.1);
  border: 1px solid rgba(220,76,60,0.15);
  color: #dc4c3c;
}
.boss-topbar__pulse {
  width: 6px; height: 6px; border-radius: 50%;
  background: #6ee7b7;
  animation: pulse-dot 1.5s ease-in-out infinite;
}

.boss-topbar__title {
  font-size: 15px; font-weight: 700;
  color: #d4a574;
  font-family: 'Noto Serif SC', serif;
  letter-spacing: 0.12em;
}

.boss-topbar__boss-wrap {
  display: flex; align-items: baseline; gap: 6px;
}
.boss-topbar__boss-name {
  font-size: 18px; font-weight: 800;
  color: #dc4c3c;
  font-family: 'Noto Serif SC', serif;
  line-height: 1;
  text-shadow: 0 0 20px rgba(220,76,60,0.2);
}
.boss-topbar__boss-tier {
  font-size: 9px; padding: 1px 6px; border-radius: 3px;
  background: rgba(212,165,116,0.12);
  border: 1px solid rgba(212,165,116,0.15);
  color: #d4a574;
  font-weight: 600;
  letter-spacing: 0.05em;
}

.auto-toggle {
  padding: 3px 10px;
  border-radius: 6px;
  font-size: 10px;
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

/* ===== Arena ===== */
.boss-arena {
  position: relative;
  border-radius: 0.5rem;
  background: var(--bg-modal-content);
  border: 1px solid rgba(212, 165, 116, 0.06);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4);
  padding: 24px 16px 28px;
  margin-top: 8px;
  margin-bottom: 16px;
  overflow: visible;
  min-height: 360px;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.boss-arena::before {
  content: ''; position: absolute; left: 0; top: 10%; width: 2px; height: 80%;
  background: linear-gradient(180deg, transparent, rgba(212, 165, 116, 0.08), transparent);
  border-radius: 1px; pointer-events: none; z-index: 1;
}
.boss-arena::after {
  content: '';
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse at 50% 30%, rgba(220, 76, 60, 0.03) 0%, transparent 70%);
  pointer-events: none;
  z-index: 0;
}

.boss-arena__monsters {
  position: relative; z-index: 2;
  display: flex; align-items: flex-start; justify-content: center; gap: 12px; flex-wrap: wrap;
}
.boss-arena__vs {
  display: flex; align-items: center; gap: 16px; padding: 16px 10% 12px; user-select: none;
}
.boss-arena__vs-line {
  flex: 1; height: 1px;
  background: linear-gradient(90deg, transparent, rgba(212,165,116,0.2), rgba(212,165,116,0.35), rgba(212,165,116,0.2), transparent);
}
.boss-arena__vs-badge {
  font-size: 14px; font-weight: 800;
  color: #dc4c3c;
  font-family: 'Noto Serif SC', serif; letter-spacing: 0.2em;
  text-shadow: 0 0 24px rgba(220,76,60,0.2);
}
.boss-arena__player-area {
  position: relative; z-index: 2;
  display: flex; justify-content: center; flex-wrap: wrap; gap: 8px;
}

/* ===== Entity cell / Floats (reused from tower) ===== */
.entity-cell { position: relative; display: flex; flex-direction: column; align-items: center; }
.entity-floats { position: absolute; bottom: 100%; left: 50%; pointer-events: none; z-index: 30; width: 0; height: 0; }
.float-num {
  position: absolute; bottom: 0; left: 0; font-weight: 800; white-space: nowrap;
  font-family: 'Noto Serif SC', serif; pointer-events: none;
  will-change: transform, opacity; transform: translateZ(0);
}
.fn-player_attack { font-size: 17px; color: #d4a574; text-shadow: 0 2px 12px rgba(212,165,116,0.3),0 0 24px rgba(0,0,0,0.8); animation: anim-attack 0.9s ease-out both; }
.fn-monster_attack { font-size: 17px; color: #dc4c3c; text-shadow: 0 2px 12px rgba(220,76,60,0.35),0 0 24px rgba(0,0,0,0.8); animation: anim-damage 0.8s ease-out both; }
.fn-crit { font-size: 23px; color: #facc15; text-shadow: 0 0 20px rgba(250,204,21,0.5),0 0 40px rgba(250,204,21,0.2),0 2px 8px rgba(0,0,0,0.9); animation: anim-crit 1.0s ease-out both; }
.fn-skill { font-size: 17px; color: #c084fc; text-shadow: 0 2px 16px rgba(192,132,252,0.35),0 0 24px rgba(0,0,0,0.8); animation: anim-skill 1.1s ease-out both; }
.fn-heal { font-size: 17px; color: #6ee7b7; text-shadow: 0 2px 16px rgba(110,231,183,0.3),0 0 24px rgba(0,0,0,0.8); animation: anim-heal 1.3s ease-out both; }
.fn-shield { font-size: 17px; color: #60a5fa; text-shadow: 0 2px 16px rgba(96,165,250,0.3),0 0 24px rgba(0,0,0,0.8); animation: anim-shield 1.0s ease-out both; }
.fn-burn { font-size: 16px; color: #fb923c; text-shadow: 0 2px 12px rgba(251,146,60,0.3),0 0 20px rgba(0,0,0,0.8); animation: anim-burn 1.0s ease-out both; }
.fn-passive { font-size: 14px; color: #34d399; text-shadow: 0 1px 8px rgba(52,211,153,0.25),0 0 16px rgba(0,0,0,0.8); animation: anim-passive 1.0s ease-out both; }
.fn-dodge { font-size: 15px; color: #a8a5a0; text-shadow: 0 0 12px rgba(168,165,160,0.25),0 0 20px rgba(0,0,0,0.8); animation: anim-dodge 0.85s ease-out both; }

@keyframes anim-attack {
  0% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(14px) scale(0.5); }
  12% { opacity: 1; transform: translateZ(0) translateX(var(--x,0px)) translateY(-3px) scale(1.18); }
  28% { transform: translateZ(0) translateX(var(--x,0px)) translateY(0) scale(1); }
  100% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(-32px) scale(0.88); }
}
@keyframes anim-damage {
  0% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)); }
  8% { opacity: 1; transform: translateZ(0) translateX(calc(var(--x,0px) - 4px)); }
  16% { transform: translateZ(0) translateX(calc(var(--x,0px) + 4px)); }
  24% { transform: translateZ(0) translateX(calc(var(--x,0px) - 2px)); }
  32% { transform: translateZ(0) translateX(var(--x,0px)); }
  100% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(-28px); }
}
@keyframes anim-crit {
  0% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) scale(0.2); }
  10% { opacity: 1; transform: translateZ(0) translateX(var(--x,0px)) scale(1.45); }
  22% { transform: translateZ(0) translateX(var(--x,0px)) scale(1.08); }
  35% { transform: translateZ(0) translateX(var(--x,0px)) scale(1.18); }
  65% { opacity: 1; transform: translateZ(0) translateX(var(--x,0px)) translateY(-12px) scale(1.08); }
  100% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(-38px) scale(0.75); }
}
@keyframes anim-skill {
  0% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(-24px) scale(0.6); }
  18% { opacity: 1; transform: translateZ(0) translateX(var(--x,0px)) translateY(2px) scale(1.12); }
  32% { transform: translateZ(0) translateX(var(--x,0px)) translateY(0) scale(1); }
  100% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(-28px) scale(0.82); }
}
@keyframes anim-heal {
  0% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(6px); }
  18% { opacity: 1; transform: translateZ(0) translateX(var(--x,0px)) translateY(-2px); }
  40% { transform: translateZ(0) translateX(calc(var(--x,0px) - 5px)) translateY(-8px); }
  65% { transform: translateZ(0) translateX(calc(var(--x,0px) + 4px)) translateY(-16px); }
  100% { opacity: 0; transform: translateZ(0) translateX(calc(var(--x,0px) - 2px)) translateY(-32px); }
}
@keyframes anim-shield {
  0% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) scale(0.4); }
  14% { opacity: 1; transform: translateZ(0) translateX(var(--x,0px)) scale(1.25); }
  30% { transform: translateZ(0) translateX(var(--x,0px)) scale(1); }
  70% { opacity: 0.9; transform: translateZ(0) translateX(var(--x,0px)) scale(0.95); }
  100% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) scale(0.85) translateY(-12px); }
}
@keyframes anim-burn {
  0% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)); }
  10% { opacity: 1; transform: translateZ(0) translateX(var(--x,0px)); }
  25% { opacity: 0.7; transform: translateZ(0) translateX(var(--x,0px)) translateY(-6px); }
  40% { opacity: 1; transform: translateZ(0) translateX(var(--x,0px)) translateY(-10px); }
  55% { opacity: 0.6; transform: translateZ(0) translateX(var(--x,0px)) translateY(-14px); }
  100% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(-32px); }
}
@keyframes anim-passive {
  0% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(4px); }
  15% { opacity: 0.85; transform: translateZ(0) translateX(var(--x,0px)) translateY(0); }
  100% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(-22px); }
}
@keyframes anim-dodge {
  0% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(4px) scale(0.7); }
  10% { opacity: 0.9; transform: translateZ(0) translateX(calc(var(--x,0px) - 6px)) translateY(-2px) scale(1.05); }
  30% { opacity: 0.7; transform: translateZ(0) translateX(calc(var(--x,0px) + 4px)) translateY(-8px) scale(0.95); }
  100% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(-28px) scale(0.8); }
}
@keyframes pulse-dot {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.3; }
}

/* ===== Rank Toggle Button ===== */
.rank-toggle {
  padding: 3px 10px; border-radius: 6px; font-size: 10px; font-weight: 600;
  border: 1px solid rgba(212,165,116,0.15); background: rgba(212,165,116,0.06); color: #d4a574;
  cursor: pointer; transition: all 0.2s; font-family: inherit; line-height: 1.4;
  letter-spacing: 0.02em;
}
.rank-toggle:hover { background: rgba(212,165,116,0.12); border-color: rgba(212,165,116,0.3); }

/* ===== Ranking Modal ===== */
.ranking-modal {
  width: 100%; max-width: 340px;
  background: var(--bg-modal-content);
  border: 1px solid rgba(212,165,116,0.12);
  border-radius: 0.5rem;
  padding: 20px 16px;
  box-shadow: 0 0 40px rgba(0,0,0,0.5);
}
.ranking-modal__header {
  display: flex; align-items: center; justify-content: space-between;
}
.ranking-modal__title {
  font-size: 15px; font-weight: 800; color: #d4a574;
  font-family: 'Noto Serif SC', serif; letter-spacing: 0.1em;
}
.ranking-modal__total { font-size: 10px; color: rgba(var(--color-overlay-rgb), 0.3); }
.ranking-modal__empty { text-align: center; padding: 24px 0; font-size: 12px; color: rgba(var(--color-overlay-rgb), 0.25); }
.ranking-modal__list { display: flex; flex-direction: column; gap: 2px; max-height: 360px; overflow-y: auto; }
.ranking-row {
  display: flex; align-items: center; gap: 8px;
  padding: 6px 8px; border-radius: 4px;
  transition: background 0.15s;
}
.ranking-row:hover { background: var(--bg-section); }
.ranking-row.is-self { background: rgba(212,165,116,0.06); border: 1px solid rgba(212,165,116,0.1); }
.ranking-row__rank { width: 24px; text-align: center; font-size: 14px; font-weight: 700; font-family: 'Noto Serif SC', serif; }
.ranking-row__name { flex: 1; font-size: 12px; color: rgba(var(--color-overlay-rgb), 0.7); font-weight: 500; }
.ranking-row.is-self .ranking-row__name { color: #d4a574; font-weight: 700; }
.ranking-row__dmg { font-size: 11px; color: #d4a574; font-weight: 600; font-variant-numeric: tabular-nums; }
.ranking-modal__close {
  display: block; margin: 0 auto; padding: 6px 24px; border-radius: 6px;
  font-size: 11px; font-weight: 600; cursor: pointer; transition: all 0.2s;
  font-family: inherit; letter-spacing: 0.05em;
  border: var(--border-section-strong); background: rgba(var(--color-overlay-rgb), 0.03); color: rgba(var(--color-overlay-rgb), 0.4);
}
.ranking-modal__close:hover { background: rgba(var(--color-overlay-rgb), 0.06); color: rgba(var(--color-overlay-rgb), 0.6); }

/* ===== Result Modal ===== */
.boss-result-overlay {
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
.boss-result__inner {
  background: var(--bg-modal-content);
  border-radius: 12px;
  padding: 32px 40px;
  min-width: 300px;
  text-align: center;
}
.boss-result--victory .boss-result__inner {
  border: 1px solid rgba(110,231,183,0.2);
  box-shadow: 0 0 40px rgba(110,231,183,0.05);
}
.boss-result--defeat .boss-result__inner {
  border: 1px solid rgba(220, 76, 60, 0.2);
}
.boss-result__icon {
  font-size: 36px; font-weight: 800;
  font-family: "Noto Serif SC", serif;
  margin-bottom: 6px; line-height: 1;
}
.icon-victory { color: #6ee7b7; }
.icon-defeat { color: #dc4c3c; }
.boss-result__title {
  font-size: 18px; font-weight: 800;
  font-family: "Noto Serif SC", serif;
}
.title-victory { color: #6ee7b7; }
.title-defeat { color: #dc4c3c; }
.boss-result__rewards { text-align: left; margin-bottom: 16px; }
.boss-result__reward-row {
  display: flex; justify-content: space-between;
  padding: 4px 0; font-size: 13px;
}
.boss-result__reward-label { color: rgba(var(--color-overlay-rgb), 0.4); }
.boss-result__reward-value--exp { color: #6ee7b7; font-weight: 600; }
.boss-result__reward-value--gold { color: #d4a574; font-weight: 600; }
.boss-result__defeat-text { color: rgba(var(--color-overlay-rgb), 0.4); font-size: 13px; margin-bottom: 16px; }

.boss-result__drops {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid rgba(var(--color-overlay-rgb), 0.04);
}
.boss-result__drops-title {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
  font-size: 12px;
  color: rgba(var(--color-overlay-rgb), 0.3);
  letter-spacing: 0.1em;
}
.boss-result__drops-line {
  flex: 1;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(212, 165, 116, 0.15), rgba(212, 165, 116, 0.25), rgba(212, 165, 116, 0.15), transparent);
}
.boss-result__drop-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: center;
}
.boss-result__drop-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: 64px;
  animation: drop-item-in 0.4s ease both;
}
.boss-result__drop-card:nth-child(1) { animation-delay: 0s; }
.boss-result__drop-card:nth-child(2) { animation-delay: 0.08s; }
.boss-result__drop-card:nth-child(3) { animation-delay: 0.16s; }
.boss-result__drop-card:nth-child(4) { animation-delay: 0.24s; }
.boss-result__drop-card:nth-child(5) { animation-delay: 0.32s; }
.boss-result__drop-card:nth-child(6) { animation-delay: 0.4s; }
.boss-result__drop-card:nth-child(7) { animation-delay: 0.48s; }
.boss-result__drop-card:nth-child(8) { animation-delay: 0.56s; }
.boss-result__drop-icon {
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
.boss-result__drop-icon:hover {
  transform: scale(1.12);
  box-shadow: 0 0 20px currentColor !important;
}
.boss-result__drop-name {
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.03em;
  white-space: nowrap;
  text-shadow: 0 0 8px transparent;
  transition: text-shadow 0.3s;
}
.boss-result__drop-card:hover .boss-result__drop-name {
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

.boss-result__actions { display: flex; gap: 10px; justify-content: center; margin-top: 8px; }

@keyframes result-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

/* ===== Buttons ===== */
.boss-btn {
  padding: 8px 24px; border-radius: 8px;
  font-size: 13px; font-weight: 600;
  cursor: pointer; transition: all 0.2s;
  font-family: inherit; letter-spacing: 0.05em;
  border: none;
}
.boss-btn--primary {
  background: rgba(110,231,183,0.08);
  border: 1px solid rgba(110,231,183,0.15);
  color: #6ee7b7;
}
.boss-btn--primary:hover {
  background: rgba(110,231,183,0.14);
  border-color: rgba(110,231,183,0.3);
}
.boss-btn--secondary {
  background: rgba(var(--color-overlay-rgb), 0.03);
  border: var(--border-section-strong);
  color: rgba(var(--color-overlay-rgb), 0.5);
}
.boss-btn--secondary:hover {
  background: rgba(var(--color-overlay-rgb), 0.06);
  color: rgba(var(--color-overlay-rgb), 0.7);
}
</style>
