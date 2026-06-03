<script setup lang="ts">
import { ref, onMounted, computed, onUnmounted } from 'vue'
import { useCharacterStore } from '../stores/character'
import { useUiStore } from '../stores/ui'
import { useNameEffect } from '../composables/useNameEffect'
import { getArenaRanking, arenaOccupy, arenaStartBattle, arenaBattleTick, arenaFinishBattle, arenaSetDefenseScheme, getSkillSchemes } from '../services/gameApi'

import MonsterUnit from '../components/battle/MonsterUnit.vue'
import PlayerUnit from '../components/battle/PlayerUnit.vue'
import SkillBar from '../components/battle/SkillBar.vue'

const characterStore = useCharacterStore()
const ui = useUiStore()
const rankings = ref<any[]>([])
const loading = ref(false)
const actionLoading = ref(false)
const schemes = ref<any[]>([])
const myRank = computed(() => rankings.value.findIndex(r => r.characterId === characterStore.character?.characterId) + 1)

// Battle state
const battleActive = ref(false)
const battleResult = ref<any>(null)
const player = ref<any>(null)
const defender = ref<any>(null) // treated as monster
const skills = ref<any[]>([])
const passiveSkills = ref<any[]>([])
const targetRank = ref(0)
const defenderName = ref('')
const pendingSkillIndex = ref<number | undefined>(undefined)

// Float system
const activeFloats = ref<any[]>([])
let floatId = 0
const battleStartTime = ref(0)
const finishingBattle = ref(false)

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

const aliveDefender = computed(() => defender.value && defender.value.hp > 0)
const playerName = computed(() => characterStore.character?.name || '道友')

const battleState = computed(() => {
  if (battleResult.value) return battleResult.value.victory ? '胜利' : '败阵'
  if (battleActive.value) return '战斗中'
  return '待战'
})

let _battleTimer: ReturnType<typeof setTimeout> | null = null

function addFloat(text: string, type: string, target: 'player' | 'monster', targetIdx: number = 0) {
  const id = ++floatId
  const sameTarget = activeFloats.value.filter((f: any) => f.target === target && f.targetIdx === targetIdx)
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

function defenderFloats() {
  return activeFloats.value.filter((f: any) => f.target === 'monster')
}

function playerFloatsFn() {
  return activeFloats.value.filter((f: any) => f.target === 'player')
}

const realmChars = ['一', '二', '三', '四', '五', '六', '七', '八', '九']

onMounted(() => { loadRanking(); loadSchemes() })
onUnmounted(() => { if (_battleTimer) { clearTimeout(_battleTimer); _battleTimer = null } })

async function loadRanking() {
  loading.value = true
  try {
    const r: any = await getArenaRanking()
    rankings.value = r.data
  } catch (e) { console.error(e) }
  finally { loading.value = false }
}

async function handleOccupy(rank: number) {
  actionLoading.value = true
  try {
    const r: any = await arenaOccupy(rank)
    ui.showToast(`成功占领第${rank}名！修炼加成 +${(r.data.bonus * 100).toFixed(0)}%`, 'success')
    loadRanking()
  } catch (e: any) {
    ui.showToast(e?.message || '占领失败', 'error')
  } finally { actionLoading.value = false }
}

async function handleChallenge(targetRankNum: number) {
  // Open battle overlay immediately (shows loading state)
  targetRank.value = targetRankNum
  battleActive.value = true
  battleResult.value = null
  activeFloats.value = []
  player.value = null
  defender.value = null
  skills.value = []
  passiveSkills.value = []

  try {
    const r: any = await arenaStartBattle(targetRankNum)
    if (r.code !== 0) {
      ui.showToast(r.message || '挑战失败', 'error')
      battleActive.value = false
      return
    }
    player.value = r.data.player
    defender.value = r.data.monsters?.[0] || null
    skills.value = r.data.skills || []
    passiveSkills.value = r.data.passiveSkills || []
    defenderName.value = r.data.defenderName || '防守者'

    // Record start time to ensure minimum battle duration
    battleStartTime.value = Date.now()
    // Start auto-battle loop
    battleTickLoop()
  } catch (e: any) {
    ui.showToast(e?.message || '启动挑战失败', 'error')
    battleActive.value = false
  }
}

async function battleTickLoop() {
  if (!battleActive.value || !player.value || !defender.value) return
  if (player.value.hp <= 0) return endBattle(false)
  if (defender.value.hp <= 0) return endBattle(true)

  try {
    let skillIdx = pendingSkillIndex.value
    pendingSkillIndex.value = undefined

    // Auto: pick first ready skill
    if (skillIdx === undefined) {
      const ready = skills.value.findIndex((s: any) => (s.remainingCooldown || 0) <= 0)
      if (ready >= 0) skillIdx = ready
    }

    const r: any = await arenaBattleTick(player.value, [defender.value], skills.value, skillIdx)
    if (r.code !== 0) return
    const tick = r.data
    player.value = tick.player
    defender.value = tick.monsters?.[0] || null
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

    // Ensure minimum battle duration so the player can see the process
    const speed = player.value?.speed || 1
    const delay = Math.max(600, Math.floor(1000 / Math.max(1, speed)))
    if (!battleActive.value) return
    _battleTimer = setTimeout(battleTickLoop, delay)
  } catch (e) {
    console.error('Arena battle tick error:', e)
  }
}

async function endBattle(victory: boolean) {
  // Keep overlay visible while finishing — don't hide during API call
  finishingBattle.value = true
  if (_battleTimer) { clearTimeout(_battleTimer); _battleTimer = null }

  // Ensure minimum battle duration so player can see the process
  const elapsed = Date.now() - battleStartTime.value
  const minDuration = 2000 // at least 2 seconds
  if (elapsed < minDuration) {
    await new Promise(r => setTimeout(r, minDuration - elapsed))
  }

  try {
    const r: any = await arenaFinishBattle(targetRank.value, victory)
    if (r.code === 0) {
      battleResult.value = { victory, ...r.data }
      await characterStore.fetchCharacter()
    } else {
      ui.showToast(r.message || '结算失败', 'error')
      battleResult.value = { victory, error: true }
    }
    loadRanking()
  } catch (e: any) {
    ui.showToast(e?.message || '结算失败', 'error')
    battleResult.value = { victory, error: true }
  } finally {
    battleActive.value = false
    finishingBattle.value = false
  }
}

function closeBattle() {
  if (_battleTimer) { clearTimeout(_battleTimer); _battleTimer = null }
  battleActive.value = false
  battleResult.value = null
  player.value = null
  defender.value = null
  skills.value = []
  passiveSkills.value = []
  activeFloats.value = []
}

async function loadSchemes() {
  try {
    const r: any = await getSkillSchemes()
    schemes.value = r.data || []
  } catch (e) { console.error(e) }
}

async function handleSchemeChange(schemeIndex: number, rank?: number) {
  try {
    await arenaSetDefenseScheme(schemeIndex)
    // Update local ranking data so the button text refreshes immediately
    if (rank) {
      const entry = rankings.value.find(r => r.rank === rank)
      if (entry) entry.defenseSchemeIndex = schemeIndex
    }
    ui.showToast('防守方案已更新', 'success')
  } catch (e: any) {
    ui.showToast(e?.message || '设置失败', 'error')
  }
}

function schemeName(index: number): string {
  const s = schemes.value.find(s => s.schemeIndex === index)
  return s?.name || `方案${index}`
}

const showSchemeMenu = ref<number | null>(null)

function toggleSchemeMenu(rank: number) {
  showSchemeMenu.value = showSchemeMenu.value === rank ? null : rank
}

function handleClickOutside() {
  showSchemeMenu.value = null
}

function selectScheme(schemeIndex: number, rank: number) {
  handleSchemeChange(schemeIndex, rank)
  showSchemeMenu.value = null
}
</script>

<template>
  <div class="arena-view-root">
    <div class="max-w-3xl mx-auto space-y-6 pb-6">
    <!-- Header -->
    <div class="flex items-center justify-between animate-fade-in">
      <div class="flex items-center gap-3">
        <div class="w-10 h-10 rounded-lg flex items-center justify-center text-lg font-bold border"
             style="border-color: rgba(212,165,116,0.2); background: rgba(212,165,116,0.06); color: #d4a574;">
          ⚔
        </div>
        <div>
          <h1 class="text-xl font-ink font-bold text-gold-400">斩 仙 台</h1>
          <p class="text-xs text-depth-400 mt-0.5">排名之争，强者为王</p>
        </div>
      </div>
      <div v-if="myRank > 0" class="text-xs text-depth-300 bg-white/[0.03] px-3 py-1.5 rounded border border-white/[0.06]">
        我的排名 · <span class="text-gold-400 font-bold">#{{ myRank }}</span>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-16">
      <span class="text-depth-400 text-sm animate-breathe">加载中...</span>
    </div>

    <!-- Rankings -->
    <div v-else class="animate-fade-in">
      <!-- Empty state -->
      <div v-if="rankings.length === 0" class="text-center py-16">
        <div class="text-4xl mb-4 opacity-20">⚔</div>
        <div class="text-sm text-depth-400">暂无排名数据</div>
      </div>

      <!-- Rank list -->
      <div class="space-y-1.5">
        <div v-for="entry in rankings" :key="entry.rank"
             class="flex items-center justify-between px-4 py-3 rounded-lg border transition-all duration-200"
             :class="entry.characterId === characterStore.character?.characterId
               ? 'border-jade-400/20 bg-jade-400/05'
               : entry.rank <= 3
                 ? 'border-gold-400/10 card-gold'
                 : 'border-white/[0.04] hover:border-white/[0.08]'"
             :style="entry.rank <= 3 ? {} : { background: 'rgba(var(--color-overlay-rgb), 0.01)' }">
          <div class="flex items-center gap-3">
            <!-- Rank badge -->
            <div class="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-center"
                 :class="entry.rank === 1 ? 'bg-gold-400/15 border border-gold-400/20' :
                         entry.rank === 2 ? 'bg-gold-400/10 border border-gold-400/15' :
                         entry.rank === 3 ? 'bg-gold-400/08 border border-gold-400/10' :
                         'bg-white/[0.02] border border-white/[0.04]'">
              <span v-if="entry.rank === 1" class="text-base">🥇</span>
              <span v-else-if="entry.rank === 2" class="text-base">🥈</span>
              <span v-else-if="entry.rank === 3" class="text-base">🥉</span>
              <span v-else class="text-xs font-bold text-depth-400">#{{ entry.rank }}</span>
            </div>

            <!-- Player info -->
            <div>
              <div class="text-sm font-bold" :class="entry.characterId ? (entry.nameEffect ? 'name-effect--' + entry.nameEffect : 'text-depth-100') : 'text-depth-500'">
                {{ entry.characterId ? entry.name : '空位' }}
              </div>
              <div v-if="entry.characterId" class="mt-0.5">
                <span class="inline-block text-[10px] leading-none px-1.5 py-1 rounded-sm text-jade-300"
                      style="background: rgba(110,231,183,0.1); border: 1px solid rgba(110,231,183,0.15);">
                  {{ entry.realm }}{{ realmChars[entry.realmLevel - 1] || '' }}重
                </span>
              </div>
            </div>
          </div>

          <div class="flex items-center gap-3 shrink-0">
            <!-- Bonus rate -->
            <div class="text-right">
              <div class="text-xs font-bold text-jade-400">+{{ (entry.bonus * 100).toFixed(0) }}%</div>
              <div class="text-[9px] text-depth-500">修炼加成</div>
            </div>
            <!-- Defense scheme (own position only) -->
            <div v-if="entry.characterId === characterStore.character?.characterId" class="relative">
              <button @click.stop="toggleSchemeMenu(entry.rank)"
                      class="px-3 py-1.5 text-[11px] font-medium rounded-lg transition-all duration-200 cursor-pointer min-w-[64px] text-center"
                      :class="showSchemeMenu === entry.rank ? 'bg-jade-400/15' : ''"
                      style="background: rgba(110,231,183,0.08); border: 1px solid rgba(110,231,183,0.15); color: #6ee7b7;">
                {{ schemeName(entry.defenseSchemeIndex) }}
              </button>
              <!-- Dropdown menu -->
              <div v-if="showSchemeMenu === entry.rank"
                   class="absolute right-0 top-full mt-1 z-50 min-w-full rounded-lg overflow-hidden"
                   style="background: rgba(var(--color-depth-900-rgb), 0.98); border: 1px solid rgba(110,231,183,0.15); box-shadow: 0 8px 32px rgba(0,0,0,0.5);">
                <button v-for="s in schemes" :key="s.schemeIndex"
                        @click="selectScheme(s.schemeIndex, entry.rank)"
                        class="block w-full text-left px-3 py-2 text-[11px] transition-colors duration-150"
                        :class="s.schemeIndex === entry.defenseSchemeIndex
                          ? 'text-jade-400 bg-jade-400/10'
                          : 'text-depth-200 hover:bg-white/5'">
                  {{ s.name || `方案${s.schemeIndex}` }}
                </button>
              </div>
            </div>
            <!-- Actions -->
            <button v-if="entry.characterId && entry.characterId !== characterStore.character?.characterId"
                    class="px-3 py-1.5 text-[11px] font-medium rounded-lg transition-all duration-200 min-w-[64px] text-center"
                    :disabled="actionLoading || battleActive"
                    style="background: rgba(212,165,116,0.08); border: 1px solid rgba(212,165,116,0.12); color: #d4a574;"
                    @mouseenter="(e)=>(e.target as HTMLElement).style.background='rgba(212,165,116,0.15)'"
                    @mouseleave="(e)=>(e.target as HTMLElement).style.background='rgba(212,165,116,0.08)'"
                    @click="handleChallenge(entry.rank)">挑战</button>
            <button v-else-if="!entry.characterId"
                    class="px-3 py-1.5 text-[11px] font-medium rounded-lg transition-all duration-200 min-w-[64px] text-center"
                    :disabled="actionLoading"
                    style="background: rgba(110,231,183,0.08); border: 1px solid rgba(110,231,183,0.12); color: #6ee7b7;"
                    @mouseenter="(e)=>(e.target as HTMLElement).style.background='rgba(110,231,183,0.15)'"
                    @mouseleave="(e)=>(e.target as HTMLElement).style.background='rgba(110,231,183,0.08)'"
                    @click="handleOccupy(entry.rank)">占领</button>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- ===== Battle Overlay ===== -->
  <Teleport to="body">
    <div v-if="battleActive || battleResult || finishingBattle" class="arena-battle-overlay">
      <div class="arena-battle-container">
        <!-- TopBar -->
        <div class="arena-topbar">
          <div class="arena-topbar__left">
            <span class="arena-topbar__status" :class="'status--' + battleState">
              <span v-if="battleState === '战斗中'" class="arena-topbar__pulse"></span>
              {{ battleState }}
            </span>
            <h1 class="arena-topbar__title">斩仙台 · 挑战</h1>
          </div>
          <div class="arena-topbar__center">
            <div class="arena-topbar__floor-wrap">
              <span class="arena-topbar__floor-num">{{ targetRank }}</span>
              <span class="arena-topbar__floor-label">名</span>
            </div>
          </div>
          <div class="arena-topbar__right">
            <button v-if="battleActive" class="arena-topbar__close-btn" @click="closeBattle">✕</button>
          </div>
        </div>

        <!-- Arena -->
        <div class="arena-field">
          <!-- Defender (Monster) -->
          <div class="arena-field__monsters">
            <div v-if="defender" class="entity-cell">
              <MonsterUnit :monster="defender" :index="0" :is-dead="defender.hp <= 0" />
              <div class="entity-floats">
                <div v-for="f in defenderFloats()" :key="f.id"
                     class="float-num" :class="'fn-' + f.type"
                     :style="{ '--x': f.xOffset + 'px' }">{{ f.text }}</div>
              </div>
            </div>
            <div v-else class="flex items-center justify-center py-8">
              <span class="text-depth-400 text-sm animate-breathe">加载中...</span>
            </div>
          </div>

          <!-- VS divider -->
          <div class="arena-field__vs">
            <span class="arena-field__vs-line"></span>
            <span class="arena-field__vs-text">VS</span>
            <span class="arena-field__vs-line"></span>
          </div>

          <!-- Challenger (Player) -->
          <div class="arena-field__player-area">
            <div class="entity-cell">
              <PlayerUnit v-if="player" :player="player" :name="playerName" />
              <div class="entity-floats">
                <div v-for="f in playerFloatsFn()" :key="f.id"
                     class="float-num" :class="'fn-' + f.type"
                     :style="{ '--x': f.xOffset + 'px' }">{{ f.text }}</div>
              </div>
            </div>
          </div>
        </div>

        <!-- SkillBar -->
        <SkillBar v-if="battleActive && player"
                  :skills="skills" :passive-skills="passiveSkills"
                  :auto-battle="false" :battle-active="battleActive"
                  :battle-result="battleResult" hide-controls stack-passives
                  @skill-click="(idx: number) => { if ((skills[idx]?.remainingCooldown || 0) <= 0) pendingSkillIndex = idx }" />

        <!-- Result Modal -->
        <div v-if="battleResult" class="arena-result-overlay">
          <div class="arena-result" :class="battleResult.victory ? 'arena-result--victory' : 'arena-result--defeat'">
            <div class="arena-result__inner">
              <button class="arena-result__close" @click="closeBattle">✕</button>
              <div class="arena-result__icon" :class="battleResult.victory ? 'icon-victory' : 'icon-defeat'">
                {{ battleResult.victory ? '胜' : '败' }}
              </div>
              <h2 class="arena-result__title" :class="battleResult.victory ? 'title-victory' : 'title-defeat'">
                {{ battleResult.victory ? '挑战成功' : '挑战失败' }}
              </h2>
              <div class="ink-divider my-4"></div>

              <div v-if="battleResult.victory" class="arena-result__rewards">
                <div class="arena-result__reward-row">
                  <span class="arena-result__reward-label">新排名</span>
                  <span class="arena-result__reward-value--gold">#{{ battleResult.newRank }}</span>
                </div>
                <div class="arena-result__reward-row">
                  <span class="arena-result__reward-label">修炼加成</span>
                  <span class="arena-result__reward-value--exp">+{{ (battleResult.bonus * 100).toFixed(0) }}%</span>
                </div>
              </div>

              <div v-else class="arena-result__defeat-text">
                修为不足，损失 {{ battleResult.expLoss?.toLocaleString() || 0 }} 修为
                <div class="text-xs text-depth-500 mt-2">挑战书未消耗</div>
              </div>

              <div class="arena-result__actions">
                <button @click="closeBattle" class="arena-btn arena-btn--primary">
                  返回斩仙台
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</div>
</template>

<style scoped>
/* ===== Ranking list styles (inherited from existing) ===== */

/* ===== Battle Overlay ===== */
.arena-battle-overlay {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--bg-modal-overlay);
  backdrop-filter: blur(10px);
  animation: arena-fade-in 0.3s ease;
  padding: 16px;
}
.arena-battle-container {
  width: 100%;
  max-width: 640px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* ===== TopBar ===== */
.arena-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  background: var(--bg-modal-content);
  border: var(--border-section);
  border-radius: 0.5rem;
  gap: 8px;
}
.arena-topbar__left { display: flex; align-items: center; gap: 10px; }
.arena-topbar__center { display: flex; align-items: center; }
.arena-topbar__right { display: flex; align-items: center; gap: 10px; }

.arena-topbar__status {
  display: flex; align-items: center; gap: 6px;
  font-size: 10px; padding: 3px 8px;
  border-radius: 999px; font-weight: 500;
}
.arena-topbar__status.status--待战 {
  background: rgba(var(--color-overlay-rgb), 0.03);
  border: var(--border-section-strong);
  color: rgba(var(--color-overlay-rgb), 0.4);
}
.arena-topbar__status.status--战斗中 {
  background: rgba(110,231,183,0.1);
  border: 1px solid rgba(110,231,183,0.15);
  color: #6ee7b7;
}
.arena-topbar__status.status--胜利 {
  background: rgba(110,231,183,0.1);
  border: 1px solid rgba(110,231,183,0.15);
  color: #6ee7b7;
}
.arena-topbar__status.status--败阵 {
  background: rgba(220,76,60,0.1);
  border: 1px solid rgba(220,76,60,0.15);
  color: #dc4c3c;
}
.arena-topbar__pulse {
  width: 6px; height: 6px; border-radius: 50%;
  background: #6ee7b7;
  animation: pulse-dot 1.5s ease-in-out infinite;
}

.arena-topbar__title {
  font-size: 15px; font-weight: 700;
  color: #d4a574;
  font-family: 'Noto Serif SC', 'STSong', serif;
  letter-spacing: 0.12em;
}

.arena-topbar__floor-wrap {
  display: flex; align-items: baseline; gap: 2px;
}
.arena-topbar__floor-num {
  font-size: 28px; font-weight: 800;
  color: #d4a574;
  font-family: 'Noto Serif SC', serif;
  line-height: 1;
}
.arena-topbar__floor-label {
  font-size: 12px; color: rgba(var(--color-overlay-rgb), 0.3);
  margin-left: 2px;
}

.arena-topbar__close-btn {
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
  font-family: inherit;
}
.arena-topbar__close-btn:hover {
  background: rgba(var(--color-overlay-rgb), 0.08);
  color: rgba(var(--color-overlay-rgb), 0.6);
}

/* ===== Arena Field ===== */
.arena-field {
  position: relative;
  border-radius: 0.5rem;
  background: var(--bg-modal-content);
  border: var(--border-section);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4);
  padding: 28px 16px;
  overflow: hidden;
  min-height: 320px;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.arena-field::before {
  content: ''; position: absolute; left: 0; top: 10%; width: 2px; height: 80%;
  background: linear-gradient(180deg, transparent, rgba(110, 231, 183, 0.08), transparent);
  border-radius: 1px; pointer-events: none; z-index: 1;
}
.arena-field__monsters {
  position: relative; z-index: 2;
  display: flex; align-items: flex-start; justify-content: center; gap: 12px; flex-wrap: wrap;
}
.arena-field__vs {
  display: flex; align-items: center; gap: 16px; padding: 12px 10%; user-select: none;
}
.arena-field__vs-line {
  flex: 1; height: 1px;
  background: linear-gradient(90deg, transparent, rgba(212,165,116,0.2), rgba(212,165,116,0.35), rgba(212,165,116,0.2), transparent);
}
.arena-field__vs-text {
  font-size: 14px; font-weight: 800; color: #d4a574;
  font-family: 'Noto Serif SC', serif; letter-spacing: 0.15em;
  text-shadow: 0 0 20px rgba(212,165,116,0.15);
}
.arena-field__player-area {
  position: relative; z-index: 2;
  display: flex; justify-content: center; flex-wrap: wrap; gap: 8px;
}

.entity-cell { position: relative; display: flex; flex-direction: column; align-items: center; }
.entity-floats { position: absolute; bottom: 100%; left: 50%; pointer-events: none; z-index: 30; width: 0; height: 0; }
.float-num {
  position: absolute; bottom: 0; left: 0; font-weight: 800; white-space: nowrap;
  font-family: 'Noto Serif SC', serif; pointer-events: none;
  will-change: transform, opacity; transform: translateZ(0);
}

/* ===== Float Animations ===== */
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
@keyframes arena-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

/* ===== Result Modal ===== */
.arena-result-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 70;
  background: var(--bg-modal-overlay);
  backdrop-filter: blur(8px);
  animation: result-fade-in 0.3s ease;
  border-radius: 0.5rem;
}
.arena-result { position: relative; }
.arena-result__close {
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
.arena-result__close:hover {
  background: rgba(var(--color-overlay-rgb), 0.08);
  color: rgba(var(--color-overlay-rgb), 0.6);
}
.arena-result__inner {
  background: var(--bg-modal-content);
  border-radius: 12px;
  padding: 32px 40px;
  min-width: 300px;
  text-align: center;
}
.arena-result--victory .arena-result__inner {
  border: 1px solid rgba(110,231,183,0.2);
  box-shadow: 0 0 40px rgba(110,231,183,0.05);
}
.arena-result--defeat .arena-result__inner {
  border: 1px solid rgba(220, 76, 60, 0.2);
}
.arena-result__icon {
  font-size: 36px; font-weight: 800;
  font-family: "Noto Serif SC", serif;
  margin-bottom: 6px; line-height: 1;
}
.icon-victory { color: #6ee7b7; }
.icon-defeat { color: #dc4c3c; }
.arena-result__title {
  font-size: 18px; font-weight: 800;
  font-family: "Noto Serif SC", serif;
}
.title-victory { color: #6ee7b7; }
.title-defeat { color: #dc4c3c; }
.arena-result__rewards { text-align: left; margin-bottom: 16px; }
.arena-result__reward-row {
  display: flex; justify-content: space-between;
  padding: 4px 0; font-size: 13px;
}
.arena-result__reward-label { color: rgba(var(--color-overlay-rgb), 0.4); }
.arena-result__reward-value--exp { color: #6ee7b7; font-weight: 600; }
.arena-result__reward-value--gold { color: #d4a574; font-weight: 600; }
.arena-result__defeat-text { color: rgba(var(--color-overlay-rgb), 0.4); font-size: 13px; margin-bottom: 16px; }
.arena-result__actions { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }

@keyframes result-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

/* ===== Buttons ===== */
.arena-btn {
  padding: 8px 24px; border-radius: 8px;
  font-size: 13px; font-weight: 600;
  cursor: pointer; transition: all 0.2s;
  font-family: inherit; letter-spacing: 0.05em;
  border: none;
}
.arena-btn--primary {
  background: rgba(110,231,183,0.08);
  border: 1px solid rgba(110,231,183,0.15);
  color: #6ee7b7;
}
.arena-btn--primary:hover {
  background: rgba(110,231,183,0.14);
  border-color: rgba(110,231,183,0.3);
}
.arena-btn--secondary {
  background: rgba(var(--color-overlay-rgb), 0.03);
  border: var(--border-section-strong);
  color: rgba(var(--color-overlay-rgb), 0.5);
}
.arena-btn--secondary:hover {
  background: rgba(var(--color-overlay-rgb), 0.06);
  color: rgba(var(--color-overlay-rgb), 0.7);
}

.arena-battle-container .ink-divider {
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(212,165,116,0.15), transparent);
  margin: 16px 0;
}
</style>
