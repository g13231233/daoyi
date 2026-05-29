<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useCharacterStore } from '../stores/character'
import { useUiStore } from '../stores/ui'
import { startBattle, battleTick, finishBattle } from '../services/gameApi'

import MonsterUnit from '../components/battle/MonsterUnit.vue'
import PlayerUnit from '../components/battle/PlayerUnit.vue'
import SkillBar from '../components/battle/SkillBar.vue'

const route = useRoute()
const router = useRouter()
const characterStore = useCharacterStore()
const ui = useUiStore()

const mapId = computed(() => parseInt(route.params.mapId as string))
const isPreview = computed(() => route.query.preview === '1')

const loading = ref(true)
const battleActive = ref(false)
const player = ref<any>(null)
const monsters = ref<any[]>([])
const skills = ref<any[]>([])
const passiveSkills = ref<any[]>([])
const battleResult = ref<any>(null)
const pendingSkillIndex = ref<number | undefined>(undefined)

// Float system
const activeFloats = ref<any[]>([])
let floatId = 0

const FLOAT_COLORS: Record<string, string> = {
  player_attack: '#d4a574',
  monster_attack: '#dc4c3c',
  crit: '#facc15',
  skill: '#c084fc',
  heal: '#6ee7b7',
  shield: '#60a5fa',
  burn: '#fb923c',
  passive: '#34d399',
  dodge: '#a8a5a0',
}

const aliveMonsters = computed(() => monsters.value.filter((m: any) => m.hp > 0))
const playerName = computed(() => characterStore.character?.name || '玩家')

let _timer: any = null

function addFloat(text: string, type: string, target: 'player' | 'monster', targetIdx: number = 0) {
  const id = ++floatId
  const sameTarget = activeFloats.value.filter(f => f.target === target && f.targetIdx === targetIdx)
  const offsets = [-80, 80, -50, 50, -25, 25, -105, 105, 0]
  const xOffset = offsets[sameTarget.length % offsets.length]
  activeFloats.value.push({ id, text, type, target, targetIdx, xOffset })
  setTimeout(() => {
    activeFloats.value = activeFloats.value.filter(f => f.id !== id)
  }, 1200)
}

function processDamageFloats(dns: any[]) {
  for (const dn of dns) {
    if (dn.isDodge) {
      const mIdx = monsters.value.findIndex((m: any) => m.id === dn.target)
      if (dn.type === 'player_attack') {
        addFloat('闪避', 'dodge', 'monster', mIdx >= 0 ? mIdx : 0)
      } else {
        addFloat('闪避', 'dodge', 'player', 0)
      }
      continue
    }
    if (dn.value <= 0) continue
    const mIdx = monsters.value.findIndex((m: any) => m.id === dn.target)

    if (dn.type === 'player_attack') {
      if (dn.isCrit) {
        addFloat(`暴击 ${dn.value}`, 'crit', 'monster', mIdx >= 0 ? mIdx : 0)
      } else {
        addFloat(`${dn.value}`, 'player_attack', 'monster', mIdx >= 0 ? mIdx : 0)
      }
    } else if (dn.type === 'monster_attack' && dn.value > 0) {
      addFloat(`${dn.value}`, 'monster_attack', 'player', 0)
    } else if (dn.type === 'skill' && dn.value > 0) {
      addFloat(`${dn.label || ''} ${dn.value}`.trim(), 'skill', 'monster', mIdx >= 0 ? mIdx : 0)
    } else if (dn.type === 'burn' && dn.value > 0) {
      const t = dn.target === -1 ? 'player' : 'monster'
      addFloat(`${dn.label || ''} ${dn.value}`.trim(), 'burn', t, dn.target === -1 ? 0 : mIdx >= 0 ? mIdx : 0)
    } else if (dn.type === 'regen' && dn.value > 0) {
      const t = dn.target === -1 ? 'player' : 'monster'
      addFloat(`${dn.label || ''} ${dn.value}`.trim(), 'heal', t, dn.target === -1 ? 0 : mIdx >= 0 ? mIdx : 0)
    } else if (dn.type === 'shield' && dn.value > 0) {
      const t = dn.target === -1 ? 'player' : 'monster'
      addFloat(`${dn.label || ''} ${dn.value}`.trim(), 'shield', t, dn.target === -1 ? 0 : mIdx >= 0 ? mIdx : 0)
    } else if (dn.type === 'passive') {
      const t = dn.target === -1 ? 'player' : 'monster'
      addFloat(`${dn.label || ''} ${dn.value}`.trim(), 'passive', t,
        dn.target === -1 ? 0 : mIdx >= 0 ? mIdx : 0)
    }
  }
}

function floatsForMonster(idx: number) {
  return activeFloats.value.filter((f: any) => f.target === 'monster' && f.targetIdx === idx)
}

function playerFloats() {
  return activeFloats.value.filter((f: any) => f.target === 'player')
}

onMounted(async () => {
  if (isPreview.value) {
    try {
      const { getMapMonsters } = await import('../services/gameApi')
      const r: any = await getMapMonsters(mapId.value)
      monsters.value = r.data || []
      player.value = { hp: 0, maxHp: 100 }
      loading.value = false
    } catch (e: any) {
      ui.showToast('加载怪物数据失败', 'error')
      router.push('/map')
    }
    return
  }

  try {
    const r: any = await startBattle(mapId.value)
    if (r.code !== 0) {
      ui.showToast(r.message || '体力不足', 'error')
      router.push('/map')
      return
    }
    player.value = r.data.player
    monsters.value = r.data.monsters
    skills.value = r.data.skills || []
    passiveSkills.value = r.data.passiveSkills || []
    if (player.value) characterStore.updateCurrentHp(player.value.hp)
    loading.value = false
    startAutoBattle()
  } catch (e: any) {
    ui.showToast(e?.response?.data?.message || '战斗初始化失败', 'error')
    router.push('/map')
  }
})

onUnmounted(() => {
  if (_timer) { clearTimeout(_timer); _timer = null }
})

async function battleTickLoop() {
  if (!player.value || !monsters.value) return
  if (player.value.hp <= 0) return endBattle(false)
  if (aliveMonsters.value.length === 0) return endBattle(true)

  try {
    const skillIdx = pendingSkillIndex.value
    pendingSkillIndex.value = undefined

    const r: any = await battleTick(player.value, monsters.value, skills.value, skillIdx)
    if (r.code !== 0) return
    const tick = r.data
    player.value = tick.player
    monsters.value = tick.monsters
    if (player.value) characterStore.updateCurrentHp(player.value.hp)
    processDamageFloats(tick.damageNumbers || [])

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
      return endBattle(tick.victory)
    }

    scheduleNextTick()
  } catch (e) {
    console.error('Battle tick error:', e)
  }
}

function scheduleNextTick() {
  if (!battleActive.value) return
  const speed = player.value?.speed || 1
  const delay = Math.max(200, Math.floor(800 / speed))
  _timer = setTimeout(battleTickLoop, delay)
}

function startAutoBattle() {
  battleActive.value = true
  battleTickLoop()
}

async function endBattle(victory: boolean) {
  battleActive.value = false
  if (_timer) { clearTimeout(_timer); _timer = null }
  try {
    const extraExp = player.value?.extraExpPct || 0
    const curHp = victory ? Math.max(0, Math.floor(player.value?.hp || 0)) : 0
    const r: any = await finishBattle(mapId.value, victory, extraExp, curHp)
    if (r.code === 0) {
      battleResult.value = r.data
      characterStore.updateCurrentHp(curHp)
      if (victory) {
        ui.showToast(`胜利！获得 ${r.data.rewards.totalExp} 修为`, 'success')
        await characterStore.fetchCharacter()
      } else {
        ui.showToast('战斗失败', 'error')
        await characterStore.fetchCharacter()
      }
    } else {
      ui.showToast(r.message || '结算失败', 'error')
    }
  } catch (e: any) {
    ui.showToast(e?.response?.data?.message || '结算失败', 'error')
  }
}

function castSkill(skillIndex: number) {
  if (!battleActive.value || battleResult.value) return
  const skill = skills.value[skillIndex]
  if (!skill || (skill.remainingCooldown || 0) > 0) return
  pendingSkillIndex.value = skillIndex
}

function handleRestart() {
  window.location.href = '/battle/' + mapId.value
}
</script>

<template>
  <div class="battle-wrapper">
    <div class="max-w-4xl mx-auto space-y-3 pb-6 px-2">
      <!-- Loading -->
      <div v-if="loading" class="flex items-center justify-center py-24">
        <div class="flex flex-col items-center gap-3">
          <div class="w-7 h-7 rounded-full border-2 border-gold-400/30 border-t-gold-400 animate-spin"></div>
          <span class="text-depth-400 text-sm">进入战斗...</span>
        </div>
      </div>

      <template v-else>
        <!-- Top bar -->
        <div class="battle-topbar">
          <div class="battle-topbar__left">
            <span v-if="battleActive && !battleResult" class="battle-topbar__status battle-topbar__status--fighting">
              <span class="battle-topbar__pulse"></span>战斗中
            </span>
            <span v-else-if="battleResult?.victory" class="battle-topbar__status battle-topbar__status--victory">胜利</span>
            <span v-else-if="battleResult && !battleResult.victory" class="battle-topbar__status battle-topbar__status--defeat">败阵</span>
            <h1 class="battle-topbar__map-name">地图 {{ mapId }}</h1>
          </div>
          <div class="battle-topbar__right">
            <div v-if="player && !battleResult" class="battle-topbar__stats">
              <span class="battle-topbar__stat">攻 <em class="stat-attack">{{ player.attack || 0 }}</em></span>
              <span class="battle-topbar__stat-sep">|</span>
              <span class="battle-topbar__stat">防 <em>{{ player.defense || 0 }}</em></span>
              <span class="battle-topbar__stat-sep">|</span>
              <span class="battle-topbar__stat">速 <em>{{ player.speed || 0 }}</em></span>
            </div>
            <button v-if="battleActive && !battleResult" class="battle-topbar__retreat-btn" @click="endBattle(false)">撤退</button>
          </div>
        </div>

        <!-- Battle arena -->
        <div class="battle-arena">
          <!-- Monsters -->
          <div class="battle-arena__monsters">
            <div v-for="(m, mi) in monsters" :key="m.id" class="entity-cell">
              <MonsterUnit :monster="m" :index="mi" :is-dead="m.hp <= 0" />
              <div class="entity-floats">
                <div v-for="f in floatsForMonster(mi)" :key="f.id"
                     class="float-num" :class="'fn-' + f.type"
                     :style="{ '--x': f.xOffset + 'px' }">
                  {{ f.text }}
                </div>
              </div>
            </div>
          </div>

          <!-- VS divider -->
          <div class="battle-arena__vs">
            <span class="battle-arena__vs-line"></span>
            <span class="battle-arena__vs-text">VS</span>
            <span class="battle-arena__vs-line"></span>
          </div>

          <!-- Player -->
          <div class="battle-arena__player-area">
            <div class="entity-cell">
              <PlayerUnit v-if="player" :player="player" :name="playerName" />
              <div class="entity-floats">
                <div v-for="f in playerFloats()" :key="f.id"
                     class="float-num" :class="'fn-' + f.type"
                     :style="{ '--x': f.xOffset + 'px' }">
                  {{ f.text }}
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Skill bar -->
        <SkillBar v-if="skills.length && !isPreview"
                  :skills="skills" :passive-skills="passiveSkills"
                  :auto-battle="false" :battle-active="battleActive"
                  :battle-result="battleResult" hide-controls
                  @skill-click="castSkill" />

        <!-- Battle result -->
        <div v-if="battleResult" class="battle-result">
          <div class="battle-result__title" :style="{ color: battleResult.victory ? '#6ee7b7' : '#dc4c3c' }">
            {{ battleResult.victory ? '战斗胜利' : '战斗失败' }}
          </div>
          <div v-if="battleResult.victory && battleResult.rewards" class="battle-result__rewards">
            <div class="battle-result__reward">修为 +{{ battleResult.rewards.totalExp }}</div>
            <div v-if="battleResult.rewards.spiritStones" class="battle-result__reward">灵石 +{{ battleResult.rewards.spiritStones }}</div>
          </div>
          <div class="battle-result__actions">
            <button v-if="battleResult.victory" @click="handleRestart"
                    class="battle-result__btn battle-result__btn--primary">再来一次</button>
            <button @click="router.push('/map')"
                    class="battle-result__btn battle-result__btn--ghost">返回地图</button>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.battle-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  background: linear-gradient(160deg, rgba(17, 17, 24, 0.95) 0%, rgba(10, 10, 15, 0.98) 100%);
  border: 1px solid rgba(255, 255, 255, 0.04);
  border-radius: 0.5rem;
  flex-wrap: wrap;
  gap: 8px;
}
.battle-topbar__left { display: flex; align-items: center; gap: 10px; }
.battle-topbar__right { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.battle-topbar__status {
  display: flex; align-items: center; gap: 6px; font-size: 10px; padding: 3px 8px;
  border-radius: 999px; font-weight: 500;
}
.battle-topbar__status--fighting { background: rgba(110,231,183,0.1); border: 1px solid rgba(110,231,183,0.15); color: #6ee7b7; }
.battle-topbar__status--victory { background: rgba(110,231,183,0.1); border: 1px solid rgba(110,231,183,0.15); color: #6ee7b7; }
.battle-topbar__status--defeat { background: rgba(220,76,60,0.1); border: 1px solid rgba(220,76,60,0.15); color: #dc4c3c; }
.battle-topbar__pulse { width: 6px; height: 6px; border-radius: 50%; background: #6ee7b7; animation: pulse-dot 1.5s ease-in-out infinite; }
.battle-topbar__map-name { font-size: 15px; font-weight: 700; color: #d4a574; font-family: 'Noto Serif SC', serif; }
.battle-topbar__stats { display: flex; align-items: center; gap: 6px; font-size: 11px; }
.battle-topbar__stat { color: rgba(255,255,255,0.5); }
.battle-topbar__stat em { font-style: normal; font-weight: 600; color: rgba(255,255,255,0.8); }
.battle-topbar__stat .stat-attack { color: #d4a574; }
.battle-topbar__stat-sep { color: rgba(255,255,255,0.1); font-size: 10px; }
.battle-topbar__retreat-btn {
  padding: 4px 14px; border-radius: 6px; font-size: 11px; font-weight: 500;
  border: 1px solid rgba(220,76,60,0.15); background: rgba(220,76,60,0.08); color: #dc4c3c;
  cursor: pointer; transition: all 0.2s; font-family: inherit;
}
.battle-topbar__retreat-btn:hover { background: rgba(220,76,60,0.15); border-color: rgba(220,76,60,0.25); }

.battle-arena {
  position: relative;
  border-radius: 0.5rem;
  background: linear-gradient(160deg, rgba(17, 17, 24, 0.95) 0%, rgba(10, 10, 15, 0.98) 100%);
  border: 1px solid rgba(255, 255, 255, 0.04);
  box-shadow: 0 2px 8px rgba(0,0,0,0.4);
  padding: 20px 16px;
  overflow: hidden;
  min-height: 420px;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.battle-arena::before {
  content: ''; position: absolute; left: 0; top: 10%; width: 2px; height: 80%;
  background: linear-gradient(180deg, transparent, rgba(110, 231, 183, 0.08), transparent);
  border-radius: 1px; pointer-events: none; z-index: 1;
}
.battle-arena__monsters { position: relative; z-index: 2; display: flex; align-items: flex-start; justify-content: center; gap: 12px; flex-wrap: wrap; }
.battle-arena__vs { display: flex; align-items: center; gap: 16px; padding: 12px 10%; user-select: none; }
.battle-arena__vs-line { flex: 1; height: 1px; background: linear-gradient(90deg, transparent, rgba(212,165,116,0.2), rgba(212,165,116,0.35), rgba(212,165,116,0.2), transparent); }
.battle-arena__vs-text { font-size: 14px; font-weight: 800; color: #d4a574; font-family: 'Noto Serif SC', serif; letter-spacing: 0.15em; text-shadow: 0 0 20px rgba(212,165,116,0.15); }
.battle-arena__player-area { position: relative; z-index: 2; display: flex; justify-content: center; flex-wrap: wrap; gap: 8px; }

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

.battle-result {
  display: flex; flex-direction: column; align-items: center; gap: 12px;
  padding: 20px; background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.04); border-radius: 0.5rem;
}
.battle-result__title { font-size: 18px; font-weight: 800; font-family: 'Noto Serif SC', serif; letter-spacing: 0.1em; }
.battle-result__rewards { display: flex; gap: 16px; font-size: 13px; color: rgba(255,255,255,0.6); }
.battle-result__reward { color: #d4a574; }
.battle-result__actions { display: flex; gap: 10px; margin-top: 4px; }
.battle-result__btn {
  padding: 8px 24px; border-radius: 8px; font-size: 13px; font-weight: 600;
  cursor: pointer; transition: all 0.2s; font-family: inherit; letter-spacing: 0.05em;
}
.battle-result__btn--primary {
  background: rgba(110,231,183,0.08); border: 1px solid rgba(110,231,183,0.15); color: #6ee7b7;
}
.battle-result__btn--primary:hover { background: rgba(110,231,183,0.14); border-color: rgba(110,231,183,0.3); }
.battle-result__btn--ghost {
  background: transparent; border: 1px solid rgba(255,255,255,0.06); color: rgba(255,255,255,0.4);
}
.battle-result__btn--ghost:hover { background: rgba(255,255,255,0.03); border-color: rgba(255,255,255,0.1); color: rgba(255,255,255,0.6); }
</style>
