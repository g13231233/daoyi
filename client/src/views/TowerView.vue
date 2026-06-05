<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useCharacterStore } from '../stores/character'
import { useUiStore } from '../stores/ui'
import {
  getTowerProgress, getTowerFloorInfo, startTowerFloor, finishTowerFloor,
  towerTick,
} from '../services/gameApi'

import MonsterUnit from '../components/battle/MonsterUnit.vue'
import PlayerUnit from '../components/battle/PlayerUnit.vue'
import SkillBar from '../components/battle/SkillBar.vue'

const autoBattle = ref(true)

const router = useRouter()
const characterStore = useCharacterStore()
const ui = useUiStore()

const loading = ref(true)
const progress = ref<any>(null)
const floor = ref(1)
const floorInfo = ref<any>(null)
const battleActive = ref(false)
const player = ref<any>(null)
const monsters = ref<any[]>([])
const skills = ref<any[]>([])
const passiveSkills = ref<any[]>([])
const battleResult = ref<any>(null)
const pendingSkillIndex = ref<number | undefined>(undefined)

// Countdown auto-next
const nextCountdown = ref(0)
let nextTimer: ReturnType<typeof setInterval> | null = null

function cancelCountdown() {
  if (nextTimer !== null) { clearInterval(nextTimer); nextTimer = null }
  nextCountdown.value = 0
}

function startNextCountdown() {
  cancelCountdown()
  nextCountdown.value = 3
  const deadline = Date.now() + 3000
  nextTimer = setInterval(() => {
    const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
    nextCountdown.value = remaining
    if (remaining <= 0) {
      cancelCountdown()
      nextFloor()
    }
  }, 200)
}

function handleNextFloor() {
  cancelCountdown()
  nextFloor()
}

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
const playerName = computed(() => characterStore.character?.name || '道友')
const isBossFloor = computed(() => floor.value % 10 === 0)
const highestFloor = computed(() => progress.value?.highestFloor || 0)

const battleState = computed(() => {
  if (battleResult.value) return battleResult.value.victory ? '通关' : '败阵'
  if (battleActive.value) return '战斗中'
  return '待战'
})

// 预览怪物数据（空闲时展示，让玩家看到怪物血量和功法）
const previewMonster = computed(() => {
  const raw = floorInfo.value?.monsters?.[0]
  if (!raw) return null
  return {
    id: 0,
    name: raw.name,
    hp: raw.hp,
    maxHp: raw.hp,
    attack: raw.attack || 0,
    defense: raw.defense || 0,
    shield: 0,
    burnRemaining: 0,
    healBlocked: false,
    passives: (raw.passives || []).map((name: string) => ({ name, rarity: raw.rarity || '蓝色' })),
    activeSkills: raw.activeSkill ? [{ name: raw.activeSkill.name, rarity: raw.activeSkill.rarity, remainingCooldown: 0 }] : [],
  }
})

// 预览玩家数据（空闲时展示基础属性）
const previewPlayer = computed(() => {
  const c = characterStore.character
  if (!c) return null
  const attrs = c.attributes || { maxHp: 100, attack: 0, defense: 0, speed: 0 }
  return {
    hp: c.currentHp ?? attrs.maxHp,
    maxHp: attrs.maxHp || c.maxHp || 100,
    attack: attrs.attack || 0,
    defense: attrs.defense || 0,
    speed: attrs.speed || 0,
    critRate: 0,
    critDmg: 0,
    dodge: 0,
    shield: 0,
    buffs: [],
  }
})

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
    // Status text (value=0 with label): 禁疗!, 灼烧, 寒蚀!, 木灵 等
    if (dn.value <= 0 && dn.label) {
      const mIdx = monsters.value.findIndex((m: any) => m.id === dn.target)
      const tgt: 'player' | 'monster' = dn.target === -1 ? 'player' : 'monster'
      const tgtIdx = dn.target === -1 ? 0 : mIdx >= 0 ? mIdx : 0
      const st = dn.type === 'regen' ? 'heal' : dn.type
      addFloat(dn.label, st, tgt, tgtIdx)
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
      const prefix = dn.label ? `${dn.label} ` : ''
      if (dn.isCrit) {
        addFloat(`${prefix}暴击 ${dn.value}`, 'crit', 'player', 0)
      } else {
        addFloat(`${prefix}${dn.value}`, 'monster_attack', 'player', 0)
      }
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

function playerFloatsFn() {
  return activeFloats.value.filter((f: any) => f.target === 'player')
}

onMounted(async () => {
  try {
    const r: any = await getTowerProgress()
    if (r.code === 0 && r.data) {
      progress.value = r.data
      floor.value = r.data.currentFloor || 1
    }
    // 获取当前楼层预览信息（怪物血量、功法等）
    try {
      const fi: any = await getTowerFloorInfo(floor.value)
      if (fi.code === 0 && fi.data) {
        floorInfo.value = fi.data
      }
    } catch { /* 预览加载失败不影响主流程 */ }
    loading.value = false
  } catch (e) {
    ui.showToast('获取通天塔信息失败', 'error')
    router.push('/map')
  }
})

onUnmounted(() => {
  if (_timer) { clearTimeout(_timer); _timer = null }
  cancelCountdown()
})

async function startFloor() {
  if (battleActive.value) return
  try {
    const r: any = await startTowerFloor(floor.value)
    if (r.code !== 0) {
      ui.showToast(r.message || '挑战失败', 'error')
      return
    }
    player.value = r.data.player
    monsters.value = r.data.monsters || []
    skills.value = r.data.skills || []
    passiveSkills.value = r.data.passiveSkills || []
    battleActive.value = true
    battleResult.value = null
    activeFloats.value = []
    tickLoop()
  } catch (e: any) {
    ui.showToast(e?.message || '启动失败', 'error')
  }
}

async function tickLoop() {
  if (!battleActive.value || !player.value) return
  if (player.value.hp <= 0) return endFloor(false)
  if (aliveMonsters.value.length === 0) return endFloor(true)

  try {
    let skillIdx = pendingSkillIndex.value
    pendingSkillIndex.value = undefined

    // 自动释放：选第一个冷却完毕的技能
    if (autoBattle.value && skillIdx === undefined) {
      const ready = skills.value.findIndex((s: any) => (s.remainingCooldown || 0) <= 0)
      if (ready >= 0) skillIdx = ready
    }

    const r: any = await towerTick(player.value, monsters.value, skills.value, skillIdx)
    if (r.code !== 0) return
    const tick = r.data
    player.value = tick.player
    monsters.value = tick.monsters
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
      return endFloor(tick.victory)
    }

    const speed = player.value?.speed || 1
    const delay = Math.max(200, Math.floor(800 / speed))
    _timer = setTimeout(tickLoop, delay)
  } catch (e) {
    console.error('Tower tick error:', e)
  }
}

async function endFloor(victory: boolean) {
  battleActive.value = false
  if (_timer) { clearTimeout(_timer); _timer = null }
  try {
    const r: any = await finishTowerFloor(floor.value, victory)
    if (r.code === 0) {
      battleResult.value = { victory, ...r.data }
      if (victory) {
        floor.value = r.data.nextFloor || floor.value + 1
        startNextCountdown()
      }
      await characterStore.fetchCharacter()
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

function handleRestart() {
  window.location.href = '/tower'
}

function nextFloor() {
  battleResult.value = null
  startFloor()
}
</script>

<template>
  <div class="tower-wrapper">
    <div class="tower-container">
      <!-- Loading -->
      <div v-if="loading" class="flex items-center justify-center py-24">
        <div class="flex flex-col items-center gap-3">
          <div class="w-7 h-7 rounded-full border-2 border-gold-400/30 border-t-gold-400 animate-spin"></div>
          <span class="text-depth-400 text-sm">登塔中...</span>
        </div>
      </div>

      <template v-else>
        <!-- ===== TopBar ===== -->
        <div class="tower-topbar">
          <div class="tower-topbar__left">
            <span class="tower-topbar__status" :class="'status--' + battleState">
              <span v-if="battleState === '战斗中'" class="tower-topbar__pulse"></span>
              {{ battleState }}
            </span>
            <h1 class="tower-topbar__title">通天塔</h1>
          </div>

          <div class="tower-topbar__center">
            <div class="tower-topbar__floor-wrap">
              <span class="tower-topbar__floor-num">{{ floor }}</span>
              <span class="tower-topbar__floor-label">层</span>
              <span v-if="isBossFloor" class="tower-topbar__boss-badge">BOSS</span>
            </div>
          </div>

          <div class="tower-topbar__right">
            <button v-if="battleActive"
                    class="auto-toggle"
                    :class="{ 'auto-toggle--on': autoBattle }"
                    @click="autoBattle = !autoBattle">
              {{ autoBattle ? '自动' : '手动' }}
            </button>
          </div>
        </div>

        <!-- ===== Arena ===== -->
        <div class="tower-arena">
          <div class="tower-arena__monsters">
            <!-- 战斗中：显示实时怪物状态 -->
            <template v-if="battleActive || battleResult">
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
            </template>
            <!-- 空闲时：显示楼层预览怪物 -->
            <template v-else-if="previewMonster">
              <div class="entity-cell">
                <MonsterUnit :monster="previewMonster" :index="0" />
              </div>
            </template>
          </div>

          <!-- VS divider -->
          <div class="tower-arena__vs">
            <span class="tower-arena__vs-line"></span>
            <span v-if="isBossFloor" class="tower-arena__vs-boss">♦ BOSS ♦</span>
            <span v-else class="tower-arena__vs-text">VS</span>
            <span class="tower-arena__vs-line"></span>
          </div>

          <!-- Player -->
          <div class="tower-arena__player-area">
            <div class="entity-cell">
              <!-- 战斗中：显示实时玩家状态 -->
              <PlayerUnit v-if="player" :player="player" :name="playerName" />
              <!-- 空闲时：显示玩家预览 -->
              <PlayerUnit v-else-if="previewPlayer" :player="previewPlayer" :name="playerName" />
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

        <!-- ===== Result Modal ===== -->
        <div v-if="battleResult" class="tower-result-overlay">
          <div class="tower-result" :class="battleResult.victory ? 'tower-result--victory' : 'tower-result--defeat'">
            <button class="tower-result__close" @click="battleResult = null; cancelCountdown()">✕</button>
            <div class="tower-result__inner">
              <div class="tower-result__icon" :class="battleResult.victory ? 'icon-victory' : 'icon-defeat'">
                {{ battleResult.victory ? '胜' : '败' }}
              </div>
              <h2 class="tower-result__title" :class="battleResult.victory ? 'title-victory' : 'title-defeat'">
                {{ battleResult.victory ? '挑战成功' : '挑战失败' }}
              </h2>
              <div class="ink-divider my-4"></div>

              <div v-if="battleResult.victory" class="tower-result__rewards">
                <div v-if="!battleResult.isNewFloor" class="tower-result__reduced-hint">重复挑战，奖励减半</div>
                <div class="tower-result__reward-row">
                  <span class="tower-result__reward-label">修为</span>
                  <span class="tower-result__reward-value--exp">+{{ battleResult.rewards.exp.toLocaleString() }}</span>
                </div>
                <div class="tower-result__reward-row">
                  <span class="tower-result__reward-label">灵石</span>
                  <span class="tower-result__reward-value--gold">+{{ battleResult.rewards.spiritStones.toLocaleString() }}</span>
                </div>
                <div v-if="battleResult.rewards.jade" class="tower-result__reward-row">
                  <span class="tower-result__reward-label">仙玉</span>
                  <span class="text-[#c084fc] font-bold">+{{ battleResult.rewards.jade }}</span>
                </div>
              </div>

              <div v-else class="tower-result__defeat-text">
                修为不足，继续修炼吧
              </div>

              <div class="tower-result__actions">
                <div v-if="battleResult.victory" class="flex items-center gap-2">
                  <button @click="handleNextFloor"
                          class="tower-btn tower-btn--primary">
                    挑战下一层
                  </button>
                  <span v-if="nextCountdown > 0" class="tower-countdown">{{ nextCountdown }}s</span>
                </div>
                <button v-else @click="handleRestart"
                        class="tower-btn tower-btn--primary">
                  重新挑战
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- ===== Start button (idle) ===== -->
        <div v-if="!battleActive && !battleResult" class="tower-bottom">
          <button @click="startFloor" class="tower-btn tower-btn--primary tower-btn--large">
            挑战第 {{ floor }} 层
          </button>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.tower-wrapper {
  max-width: 640px;
  margin: 0 auto;
  padding: 12px 12px 24px;
}

/* ===== TopBar ===== */
.tower-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  background: var(--bg-modal-content);
  border: var(--border-section);
  border-radius: 0.5rem;
  gap: 8px;
}
.tower-topbar__left { display: flex; align-items: center; gap: 10px; }
.tower-topbar__center { display: flex; align-items: center; }
.tower-topbar__right { display: flex; align-items: center; gap: 10px; }

.tower-topbar__status {
  display: flex; align-items: center; gap: 6px;
  font-size: 10px; padding: 3px 8px;
  border-radius: 999px; font-weight: 500;
}
.tower-topbar__status.status--待战 {
  background: rgba(var(--color-overlay-rgb), 0.03);
  border: var(--border-section-strong);
  color: rgba(var(--color-overlay-rgb), 0.4);
}
.tower-topbar__status.status--战斗中 {
  background: rgba(110,231,183,0.1);
  border: 1px solid rgba(110,231,183,0.15);
  color: #6ee7b7;
}
.tower-topbar__status.status--通关 {
  background: rgba(110,231,183,0.1);
  border: 1px solid rgba(110,231,183,0.15);
  color: #6ee7b7;
}
.tower-topbar__status.status--败阵 {
  background: rgba(220,76,60,0.1);
  border: 1px solid rgba(220,76,60,0.15);
  color: #dc4c3c;
}
.tower-topbar__pulse {
  width: 6px; height: 6px; border-radius: 50%;
  background: #6ee7b7;
  animation: pulse-dot 1.5s ease-in-out infinite;
}

.tower-topbar__title {
  font-size: 15px; font-weight: 700;
  color: #d4a574;
  font-family: 'Noto Serif SC', 'STSong', serif;
  letter-spacing: 0.12em;
}

.tower-topbar__floor-wrap {
  display: flex; align-items: baseline; gap: 2px;
}
.tower-topbar__floor-num {
  font-size: 28px; font-weight: 800;
  color: #d4a574;
  font-family: 'Noto Serif SC', serif;
  line-height: 1;
}
.tower-topbar__floor-label {
  font-size: 12px; color: rgba(var(--color-overlay-rgb), 0.3);
  margin-left: 2px;
}
.tower-topbar__boss-badge {
  font-size: 9px; padding: 1px 6px; border-radius: 3px;
  background: rgba(220,76,60,0.15);
  border: 1px solid rgba(220,76,60,0.2);
  color: #dc4c3c;
  font-weight: 600;
  letter-spacing: 0.05em;
  margin-left: 6px;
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
.tower-arena {
  position: relative;
  border-radius: 0.5rem;
  background: var(--bg-modal-content);
  border: var(--border-section);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4);
  padding: 28px 16px;
  margin-top: 8px;
  overflow: hidden;
  min-height: 320px;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.tower-arena::before {
  content: ''; position: absolute; left: 0; top: 10%; width: 2px; height: 80%;
  background: linear-gradient(180deg, transparent, rgba(110, 231, 183, 0.08), transparent);
  border-radius: 1px; pointer-events: none; z-index: 1;
}
.tower-arena__monsters {
  position: relative; z-index: 2;
  display: flex; align-items: flex-start; justify-content: center; gap: 12px; flex-wrap: wrap;
}
.tower-arena__vs {
  display: flex; align-items: center; gap: 16px; padding: 12px 10%; user-select: none;
}
.tower-arena__vs-line {
  flex: 1; height: 1px;
  background: linear-gradient(90deg, transparent, rgba(212,165,116,0.2), rgba(212,165,116,0.35), rgba(212,165,116,0.2), transparent);
}
.tower-arena__vs-text {
  font-size: 14px; font-weight: 800; color: #d4a574;
  font-family: 'Noto Serif SC', serif; letter-spacing: 0.15em;
  text-shadow: 0 0 20px rgba(212,165,116,0.15);
}
.tower-arena__vs-boss {
  font-size: 16px; font-weight: 800;
  color: #dc4c3c;
  font-family: 'Noto Serif SC', serif; letter-spacing: 0.2em;
  text-shadow: 0 0 24px rgba(220,76,60,0.2), 0 0 48px rgba(220,76,60,0.08);
}
.tower-arena__player-area {
  position: relative; z-index: 2;
  display: flex; justify-content: center; flex-wrap: wrap; gap: 8px;
}

/* ===== Floats ===== */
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

/* ===== Result Modal ===== */
.tower-result-overlay {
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
.tower-result {
  position: relative;
}
.tower-result__close {
  position: absolute;
  top: 12px;
  right: 14px;
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 4px;
  background: rgba(var(--color-overlay-rgb), 0.04);
  color: rgba(var(--color-overlay-rgb), 0.3);
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s;
  z-index: 1;
  font-family: inherit;
}
.tower-result__close:hover {
  background: rgba(var(--color-overlay-rgb), 0.08);
  color: rgba(var(--color-overlay-rgb), 0.6);
}
.tower-result__inner {
  background: var(--bg-modal-content);
  border-radius: 12px;
  padding: 32px 40px;
  min-width: 300px;
  text-align: center;
}
.tower-result--victory .tower-result__inner {
  border: 1px solid rgba(110,231,183,0.2);
  box-shadow: 0 0 40px rgba(110,231,183,0.05);
}
.tower-result--defeat .tower-result__inner {
  border: 1px solid rgba(220, 76, 60, 0.2);
}
.tower-result__icon {
  font-size: 36px; font-weight: 800;
  font-family: "Noto Serif SC", serif;
  margin-bottom: 6px; line-height: 1;
}
.icon-victory { color: #6ee7b7; }
.icon-defeat { color: #dc4c3c; }
.tower-result__title {
  font-size: 18px; font-weight: 800;
  font-family: "Noto Serif SC", serif;
}
.title-victory { color: #6ee7b7; }
.title-defeat { color: #dc4c3c; }
.tower-result__rewards { text-align: left; margin-bottom: 16px; }
.tower-result__reward-row {
  display: flex; justify-content: space-between;
  padding: 4px 0; font-size: 13px;
}
.tower-result__reward-label { color: rgba(var(--color-overlay-rgb), 0.4); }
.tower-result__reward-value--exp { color: #6ee7b7; font-weight: 600; }
.tower-result__reward-value--gold { color: #d4a574; font-weight: 600; }
.tower-result__reduced-hint { font-size: 11px; color: rgba(251,146,60,0.6); text-align: center; margin-bottom: 8px; letter-spacing: 0.03em; }
.tower-result__defeat-text { color: rgba(var(--color-overlay-rgb), 0.4); font-size: 13px; margin-bottom: 16px; }
.tower-result__actions { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }

@keyframes result-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

/* ===== Bottom ===== */
.tower-bottom {
  margin-top: 8px;
  display: flex; flex-direction: column; gap: 12px;
  padding: 20px;
  background: var(--bg-modal-content);
  border: var(--border-section);
  border-radius: 0.5rem;
  text-align: center;
}

/* ===== Buttons ===== */
.tower-btn {
  padding: 8px 24px; border-radius: 8px;
  font-size: 13px; font-weight: 600;
  cursor: pointer; transition: all 0.2s;
  font-family: inherit; letter-spacing: 0.05em;
  border: none;
}
.tower-btn--primary {
  background: rgba(110,231,183,0.08);
  border: 1px solid rgba(110,231,183,0.15);
  color: #6ee7b7;
}
.tower-btn--primary:hover {
  background: rgba(110,231,183,0.14);
  border-color: rgba(110,231,183,0.3);
}
.tower-btn--secondary {
  background: rgba(var(--color-overlay-rgb), 0.03);
  border: var(--border-section-strong);
  color: rgba(var(--color-overlay-rgb), 0.5);
}
.tower-btn--secondary:hover {
  background: rgba(var(--color-overlay-rgb), 0.06);
  color: rgba(var(--color-overlay-rgb), 0.7);
}
.tower-btn--ghost {
  background: transparent;
  border: 1px solid transparent;
  color: rgba(var(--color-overlay-rgb), 0.3);
}
.tower-btn--ghost:hover {
  color: rgba(var(--color-overlay-rgb), 0.5);
}
.tower-btn--large {
  padding: 12px 32px;
  font-size: 15px;
}
.tower-countdown {
  font-size: 12px;
  font-weight: 700;
  color: rgba(110, 231, 183, 0.5);
  font-variant-numeric: tabular-nums;
  min-width: 28px;
  text-align: center;
}
</style>
