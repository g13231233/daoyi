<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useCharacterStore } from '../stores/character'
import { useUiStore } from '../stores/ui'
import { connectSocket, getSocket } from '../services/socket'
import { useAuthStore } from '../stores/auth'
import { getMapBg } from '../utils/mapTheme'

import BattleTopBar from '../components/battle/BattleTopBar.vue'
import MonsterUnit from '../components/battle/MonsterUnit.vue'
import TeamMemberUnit from '../components/battle/TeamMemberUnit.vue'
import SkillBar from '../components/battle/SkillBar.vue'
import BattleResult from '../components/battle/BattleResult.vue'
import { useTeamBattle, type FloatItem } from '../composables/useTeamBattle'

const route = useRoute()
const router = useRouter()
const characterStore = useCharacterStore()
const authStore = useAuthStore()
const ui = useUiStore()

const teamId = computed(() => route.params.teamId as string)
const loading = ref(true)

const teamBattle = useTeamBattle(teamId.value)
const myCharacterId = computed(() => characterStore.character?.characterId || '')

const mapBg = computed(() => getMapBg(teamBattle.mapId.value))

const myMemberData = computed(() => {
  if (!teamBattle.members.value) return null
  return teamBattle.members.value.find((m: any) => m.characterId === myCharacterId.value) || null
})

const mySkills = computed(() => {
  return myMemberData.value?.skills || []
})

const myPassiveSkills = computed(() => {
  return myMemberData.value?.passiveSkills || []
})

const autoBattle = ref(true)

// 自动释放功法：成员数据更新时检测冷却并自动释放
let lastAutoCast = 0
watch(myMemberData, (member) => {
  if (!autoBattle.value || !member || !teamBattle.battleActive.value || teamBattle.battleResult.value) return
  const now = Date.now()
  if (now - lastAutoCast < 800) return
  const skills = member.skills || member.activeSkills || []
  const idx = skills.findIndex((s: any) => (s.remainingCooldown || 0) <= 0)
  if (idx >= 0) {
    lastAutoCast = now
    teamBattle.useSkill(idx)
  }
}, { deep: true })

function floatsForMonster(idx: number) {
  return teamBattle.activeFloats.value.filter((f: FloatItem) => f.target === 'monster' && f.targetIdx === idx)
}

function floatsForMember(idx: number) {
  return teamBattle.activeFloats.value.filter((f: FloatItem) => f.target === 'player' && f.targetIdx === idx)
}

onMounted(async () => {
  const token = authStore.token
  if (!token) {
    ui.showToast('未登录', 'error')
    router.push('/login')
    return
  }

  if (!getSocket()) {
    connectSocket(token)
  }

  await new Promise<void>((resolve) => {
    const sock = getSocket()
    if (sock?.connected) { resolve(); return }
    const check = setInterval(() => {
      if (getSocket()?.connected) { clearInterval(check); resolve() }
    }, 100)
    setTimeout(() => { clearInterval(check); resolve() }, 5000)
  })

  const sock = getSocket()
  if (sock) {
    sock.emit('team:join', { teamId: teamId.value })
  }

  // Always set up listeners (idempotent after first call)
  teamBattle.setupListeners()
  teamBattle.startPing()

  // If battle already ended and we have result, show it directly
  if (teamBattle.battleResult.value) {
    loading.value = false
    return
  }

  // Request current state from server + start/re-enter battle
  // This handles: first entry, re-entry after nav, page refresh
  teamBattle.requestBattleState()
  teamBattle.requestTeamInfo()
  teamBattle.startBattle()

  loading.value = false
})

onUnmounted(() => {
  // Keep socket listeners alive so battle continues in background
})

// Redirect to map if battle room was cleaned up while away
watch(() => teamBattle.roomGone.value, (gone) => {
  if (gone) {
    ui.showToast('战斗已结束', 'info')
    router.push('/map')
  }
})

function handleGoBack() {
  router.push('/map')
}

function handleSkillClick(index: number) {
  teamBattle.useSkill(index)
}

function handleRetreat() {
  teamBattle.retreat()
}
</script>

<template>
  <div class="max-w-5xl mx-auto space-y-3 pb-6 px-2">
    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-24">
      <div class="flex flex-col items-center gap-3">
        <div class="w-7 h-7 rounded-full border-2 border-gold-400/30 border-t-gold-400 animate-spin"></div>
        <span class="text-depth-400 text-sm">进入组队战斗...</span>
      </div>
    </div>

    <template v-else>
      <!-- Top Bar -->
      <BattleTopBar :map-id="teamBattle.mapId.value" :battle-active="teamBattle.battleActive.value"
                    :battle-result="teamBattle.battleResult.value"
                    :auto-battle="autoBattle"
                    @update:auto-battle="autoBattle = $event"
                    is-team :team-members="teamBattle.members.value?.map((m: any) => m.name) || []"
                    @retreat="handleRetreat" />

      <!-- Battle arena wrapper (for wave badge positioning) -->
      <div class="relative">
        <!-- Wave badge on top border -->
        <div v-if="teamBattle.battleActive.value"
             class="absolute top-[4px] left-1/2 -translate-x-1/2 z-10 flex items-center gap-2 px-3">
          <div class="h-px w-8 bg-white/[0.06]"></div>
          <span class="text-[9px] font-medium tracking-widest text-jade-400/50 whitespace-nowrap">
            第 {{ teamBattle.currentWave.value }} / 3 波
          </span>
          <div class="h-px w-8 bg-white/[0.06]"></div>
        </div>

        <!-- Battle arena -->
        <div class="battle-arena" :style="{ '--map-bg': mapBg }">
        <template v-if="teamBattle.monsters.value?.length || teamBattle.battleResult.value">
          <!-- Monsters -->
          <div class="battle-arena__monsters">
            <div v-for="(m, mi) in teamBattle.monsters.value" :key="m.id" class="entity-cell">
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

          <!-- Player area -->
          <div class="battle-arena__player-area">
            <div v-for="(member, mi) in teamBattle.members.value" :key="member.characterId" class="entity-cell">
              <TeamMemberUnit :member="member" :index="mi"
                              :is-leader="mi === 0"
                              :latency="teamBattle.latency.value" />
              <div class="entity-floats">
                <div v-for="f in floatsForMember(mi)" :key="f.id"
                     class="float-num" :class="'fn-' + f.type"
                     :style="{ '--x': f.xOffset + 'px' }">
                  {{ f.text }}
                </div>
              </div>
            </div>
          </div>
        </template>
        <div v-else class="flex items-center justify-center py-24 text-depth-400 text-sm">
          等待战斗开始...
        </div>
      </div>
      </div> <!-- /battle-arena-wrapper -->

      <!-- Skill Bar -->
      <SkillBar v-if="teamBattle.battleActive.value || mySkills.length"
                :skills="mySkills" :passive-skills="myPassiveSkills"
                :auto-battle="false" :battle-active="teamBattle.battleActive.value"
                :battle-result="teamBattle.battleResult.value" hide-controls stack-passives
                @skill-click="handleSkillClick" />

      <!-- Result -->
      <BattleResult v-if="teamBattle.battleResult.value" :result="teamBattle.battleResult.value"
                    :map-id="teamBattle.mapId.value"
                    :character-id="myCharacterId" restart-delay="5"
                    @go-back="handleGoBack"
                    @restart="teamBattle.restartBattle" />
    </template>
  </div>
</template>

<style scoped>
/* ============================================================
   Battle Arena (1:1 match with BattleArena.vue design)
   ============================================================ */
.battle-arena {
  position: relative;
  border-radius: 0.5rem;
  background: var(--bg-modal-content);
  border: var(--border-section);
  box-shadow: 0 2px 8px rgba(0,0,0,0.4);
  padding: 20px 16px 4px;
  overflow: hidden;
  min-height: 320px;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.battle-arena::before {
  content: '';
  position: absolute;
  left: 0;
  top: 10%;
  width: 2px;
  height: 80%;
  background: linear-gradient(180deg, transparent, rgba(110, 231, 183, 0.08), transparent);
  border-radius: 1px;
  pointer-events: none;
  z-index: 1;
}
.battle-arena::after {
  content: '';
  position: absolute;
  inset: 0;
  background: var(--map-bg);
  opacity: 0.08;
  pointer-events: none;
  z-index: 0;
}

/* === Monsters row === */
.battle-arena__monsters {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 6px;
  flex-wrap: wrap;
  align-content: flex-end;
  flex: none;
  height: 200px;
}

/* === VS divider === */
.battle-arena__vs {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 12px 10%;
  user-select: none;
}
.battle-arena__vs-line {
  flex: 1;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(212, 165, 116, 0.2), rgba(212, 165, 116, 0.35), rgba(212, 165, 116, 0.2), transparent);
}
.battle-arena__vs-text {
  font-size: 14px;
  font-weight: 800;
  color: #d4a574;
  font-family: 'Noto Serif SC', serif;
  letter-spacing: 0.15em;
  text-shadow: 0 0 20px rgba(212, 165, 116, 0.15);
  line-height: 1;
}

/* === Player area === */
.battle-arena__player-area {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: row;
  justify-content: center;
  flex-wrap: wrap;
  gap: 4px;
}
.battle-arena__player-area .entity-cell {
  flex: 0 0 auto;
}

/* === Entity cell wrapper for float positioning === */
.entity-cell {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
}

/* === Float container above each entity === */
.entity-floats {
  position: absolute;
  bottom: 100%;
  left: 50%;
  pointer-events: none;
  z-index: 30;
  width: 0;
  height: 0;
}

/* ============================================================
   BASE FLOAT — shared styles for all types
   ============================================================ */
.float-num {
  position: absolute;
  bottom: 0;
  left: 0;
  font-weight: 800;
  white-space: nowrap;
  font-family: 'Noto Serif SC', serif;
  pointer-events: none;
  will-change: transform, opacity;
  transform: translateZ(0);
}

/* ============================================================
   1. 普攻 (player_attack)
   ============================================================ */
.fn-player_attack {
  font-size: 17px;
  color: #d4a574;
  text-shadow: 0 2px 12px rgba(212, 165, 116, 0.3), 0 0 24px rgba(0, 0, 0, 0.8);
  animation: anim-attack 0.9s ease-out both;
}
@keyframes anim-attack {
  0% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(14px) scale(0.5); }
  12% { opacity: 1; transform: translateZ(0) translateX(var(--x,0px)) translateY(-3px) scale(1.18); }
  28% { transform: translateZ(0) translateX(var(--x,0px)) translateY(0) scale(1); }
  100% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(-32px) scale(0.88); }
}

/* ============================================================
   2. 伤害 (monster_attack)
   ============================================================ */
.fn-monster_attack {
  font-size: 17px;
  color: #dc4c3c;
  text-shadow: 0 2px 12px rgba(220, 76, 60, 0.35), 0 0 24px rgba(0, 0, 0, 0.8);
  animation: anim-damage 0.8s ease-out both;
}
@keyframes anim-damage {
  0% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)); }
  8% { opacity: 1; transform: translateZ(0) translateX(calc(var(--x,0px) - 4px)); }
  16% { transform: translateZ(0) translateX(calc(var(--x,0px) + 4px)); }
  24% { transform: translateZ(0) translateX(calc(var(--x,0px) - 2px)); }
  32% { transform: translateZ(0) translateX(var(--x,0px)); }
  100% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(-28px); }
}

/* ============================================================
   3. 暴击 (crit)
   ============================================================ */
.fn-crit {
  font-size: 23px;
  color: #facc15;
  text-shadow: 0 0 20px rgba(250, 204, 21, 0.5), 0 0 40px rgba(250, 204, 21, 0.2), 0 2px 8px rgba(0,0,0,0.9);
  animation: anim-crit 1.0s ease-out both;
}
@keyframes anim-crit {
  0% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) scale(0.2); }
  10% { opacity: 1; transform: translateZ(0) translateX(var(--x,0px)) scale(1.45); }
  22% { transform: translateZ(0) translateX(var(--x,0px)) scale(1.08); }
  35% { transform: translateZ(0) translateX(var(--x,0px)) scale(1.18); }
  65% { opacity: 1; transform: translateZ(0) translateX(var(--x,0px)) translateY(-12px) scale(1.08); }
  100% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(-38px) scale(0.75); }
}

/* ============================================================
   4. 技能 (skill)
   ============================================================ */
.fn-skill {
  font-size: 17px;
  color: #c084fc;
  text-shadow: 0 2px 16px rgba(192, 132, 252, 0.35), 0 0 24px rgba(0, 0, 0, 0.8);
  animation: anim-skill 1.1s ease-out both;
}
@keyframes anim-skill {
  0% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(-24px) scale(0.6); }
  18% { opacity: 1; transform: translateZ(0) translateX(var(--x,0px)) translateY(2px) scale(1.12); }
  32% { transform: translateZ(0) translateX(var(--x,0px)) translateY(0) scale(1); }
  100% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(-28px) scale(0.82); }
}

/* ============================================================
   5. 回血 (heal)
   ============================================================ */
.fn-heal {
  font-size: 17px;
  color: #6ee7b7;
  text-shadow: 0 2px 16px rgba(110, 231, 183, 0.3), 0 0 24px rgba(0, 0, 0, 0.8);
  animation: anim-heal 1.3s ease-out both;
}
@keyframes anim-heal {
  0% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(6px); }
  18% { opacity: 1; transform: translateZ(0) translateX(var(--x,0px)) translateY(-2px); }
  40% { transform: translateZ(0) translateX(calc(var(--x,0px) - 5px)) translateY(-8px); }
  65% { transform: translateZ(0) translateX(calc(var(--x,0px) + 4px)) translateY(-16px); }
  100% { opacity: 0; transform: translateZ(0) translateX(calc(var(--x,0px) - 2px)) translateY(-32px); }
}

/* ============================================================
   6. 护盾 (shield)
   ============================================================ */
.fn-shield {
  font-size: 17px;
  color: #60a5fa;
  text-shadow: 0 2px 16px rgba(96, 165, 250, 0.3), 0 0 24px rgba(0, 0, 0, 0.8);
  animation: anim-shield 1.0s ease-out both;
}
@keyframes anim-shield {
  0% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) scale(0.4); }
  14% { opacity: 1; transform: translateZ(0) translateX(var(--x,0px)) scale(1.25); }
  30% { transform: translateZ(0) translateX(var(--x,0px)) scale(1); }
  70% { opacity: 0.9; transform: translateZ(0) translateX(var(--x,0px)) scale(0.95); }
  100% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) scale(0.85) translateY(-12px); }
}

/* ============================================================
   7. 灼烧 (burn)
   ============================================================ */
.fn-burn {
  font-size: 16px;
  color: #fb923c;
  text-shadow: 0 2px 12px rgba(251, 146, 60, 0.3), 0 0 20px rgba(0, 0, 0, 0.8);
  animation: anim-burn 1.0s ease-out both;
}
@keyframes anim-burn {
  0% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)); }
  10% { opacity: 1; transform: translateZ(0) translateX(var(--x,0px)); }
  25% { opacity: 0.7; transform: translateZ(0) translateX(var(--x,0px)) translateY(-6px); }
  40% { opacity: 1; transform: translateZ(0) translateX(var(--x,0px)) translateY(-10px); }
  55% { opacity: 0.6; transform: translateZ(0) translateX(var(--x,0px)) translateY(-14px); }
  100% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(-32px); }
}

/* ============================================================
   8. 被动 (passive)
   ============================================================ */
.fn-passive {
  font-size: 14px;
  color: #34d399;
  text-shadow: 0 1px 8px rgba(52, 211, 153, 0.25), 0 0 16px rgba(0, 0, 0, 0.8);
  animation: anim-passive 1.0s ease-out both;
}
@keyframes anim-passive {
  0% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(4px); }
  15% { opacity: 0.85; transform: translateZ(0) translateX(var(--x,0px)) translateY(0); }
  100% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(-22px); }
}

/* ============================================================
   9. 闪避 (dodge)
   ============================================================ */
.fn-dodge {
  font-size: 15px;
  color: #a8a5a0;
  text-shadow: 0 0 12px rgba(168, 165, 160, 0.25), 0 0 20px rgba(0, 0, 0, 0.8);
  animation: anim-dodge 0.85s ease-out both;
}
@keyframes anim-dodge {
  0% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(4px) scale(0.7); }
  10% { opacity: 0.9; transform: translateZ(0) translateX(calc(var(--x,0px) - 6px)) translateY(-2px) scale(1.05); }
  30% { opacity: 0.7; transform: translateZ(0) translateX(calc(var(--x,0px) + 4px)) translateY(-8px) scale(0.95); }
  100% { opacity: 0; transform: translateZ(0) translateX(var(--x,0px)) translateY(-28px) scale(0.8); }
}
</style>
