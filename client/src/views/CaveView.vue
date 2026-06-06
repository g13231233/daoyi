<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useCharacterStore } from '../stores/character'
import { useUiStore } from '../stores/ui'
import { useAuthStore } from '../stores/auth'
import { useMonthlyCardStore } from '../stores/monthlyCard'
import { toggleCultivation, breakthrough, claimOfflineExp, syncCultivationExp, uploadAvatar } from '../services/gameApi'
import { formatNumber } from '../utils/format'
import { titleTextStyle } from '../utils/constants'
import { useNameEffect } from '../composables/useNameEffect'

const router = useRouter()
const characterStore = useCharacterStore()
const ui = useUiStore()
const auth = useAuthStore()
const { effectClass, effectOn } = useNameEffect()
const monthlyCardStore = useMonthlyCardStore()

const maxCultivationHours = computed(() => {
  return monthlyCardStore.activeCardTier?.benefits.maxCultivationHours || 8
})
const maxCultivationSeconds = computed(() => maxCultivationHours.value * 3600)

const cultivating = ref(false)
const showBreakthrough = ref(false)
const breakthroughPills = ref(0)
const avatarUploading = ref(false)
const breakthroughCooldown = ref(0)
const cultivationElapsed = ref(0)

const accumulatedExp = ref(0)
let cultivationInterval: any = null
let syncInterval: any = null
let cooldownInterval: any = null
let elapsedTimer: any = null

const char = computed(() => characterStore.character)
const expPerSecond = computed(() => char.value?.cultivationRate || 20)
const expPct = computed(() => {
  if (!char.value || !char.value.expRequired) return 0
  return Math.min(100, (char.value.exp / char.value.expRequired) * 100)
})
const displayExp = computed(() => {
  if (!char.value) return { current: 0, max: 100 }
  return {
    current: Math.floor(Math.min(char.value.exp, char.value.expRequired)),
    max: Math.floor(char.value.expRequired || 100),
  }
})
const realmDisplay = computed(() => {
  if (!char.value) return ''
  const nums = ['一', '二', '三', '四', '五', '六', '七', '八', '九']
  return `${char.value.realm}${nums[char.value.realmLevel - 1]}重`
})

const levelDots = computed(() => {
  if (!char.value) return []
  return Array.from({ length: 9 }, (_, i) => i + 1 <= char.value!.realmLevel)
})

const levelNames = computed(() => {
  const nums = ['一', '二', '三', '四', '五', '六', '七', '八', '九']
  return nums[(char.value?.realmLevel || 1) - 1]
})

const remainingPills = computed(() => {
  return char.value?.pillInventory?.['突破丹'] ?? 0
})

const breakthroughRate = computed(() => {
  if (!char.value) return 0
  // Base rate from server (avoids client/server config drift)
  const base = char.value.breakthroughRate ?? 0.5
  const pillBonus = breakthroughPills.value * 0.05
  const failBonus = (char.value.consecutiveFailures || 0) * 0.10
  return Math.min(1, base + pillBonus + failBonus)
})

const isOnCooldown = computed(() => breakthroughCooldown.value > 0)

function formatCultivationTime(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (h > 0) return `${h}时${m}分`
  return `${m}分`
}

onMounted(async () => {
  // 先领取离线经验（必须在 fetchCharacter 之前，因为后者会更新 lastOnlineAt）
  let offlineExpGain = 0
  let autoStopped = false
  try {
    const res: any = await claimOfflineExp()
    offlineExpGain = res.data.expGain || 0
    autoStopped = res.data.autoStopped || false
  } catch { /* ignore */ }

  // 再拉取最新角色信息（会重置 lastOnlineAt 为当前时间）
  await characterStore.fetchCharacter()

  if (char.value?.isCultivating) {
    cultivating.value = true
    startCultivationLoop()
  }

  // Sync breakthrough cooldown from server (e.g. after page refresh)
  if (char.value?.breakthroughCooldownUntil) {
    const remaining = Math.ceil((char.value.breakthroughCooldownUntil - Date.now()) / 1000)
    if (remaining > 0) {
      breakthroughCooldown.value = remaining
      cooldownInterval = setInterval(() => {
        breakthroughCooldown.value--
        if (breakthroughCooldown.value <= 0) {
          clearInterval(cooldownInterval)
          cooldownInterval = null
          breakthroughCooldown.value = 0
        }
      }, 1000)
    }
  }

  // 显示离线收益提示
  if (offlineExpGain > 0) {
    ui.showToast(`悟道归来 · 获得 ${formatNumber(offlineExpGain)} 修为`, 'success')
  }
  if (autoStopped) {
    cultivating.value = false
    clearAllIntervals()
    ui.showToast('修炼圆满 · 时辰已到，自动止息', 'info')
  }
})

onUnmounted(() => { clearAllIntervals(); syncToServer() })

function clearAllIntervals() {
  if (cultivationInterval) { clearInterval(cultivationInterval); cultivationInterval = null }
  if (syncInterval) { clearInterval(syncInterval); syncInterval = null }
  if (cooldownInterval) { clearInterval(cooldownInterval); cooldownInterval = null }
  if (elapsedTimer) { clearInterval(elapsedTimer); elapsedTimer = null }
}

function updateCultivationElapsed() {
  if (char.value?.cultivationStartedAt) {
    const elapsed = Math.floor((Date.now() - char.value.cultivationStartedAt) / 1000)
    cultivationElapsed.value = Math.min(elapsed, maxCultivationSeconds.value)
  }
}

async function toggleCult() {
  const { autoStopped } = await syncToServer()
  if (autoStopped) {
    cultivating.value = false
    clearAllIntervals()
    await characterStore.fetchCharacter()
    ui.showToast('修炼圆满 · 时辰已到，自动止息', 'info')
    return
  }
  cultivating.value = !cultivating.value
  try {
    await toggleCultivation()
    if (cultivating.value) startCultivationLoop()
    else clearAllIntervals()
  } catch {
    cultivating.value = !cultivating.value
  }
}

function startCultivationLoop() {
  accumulatedExp.value = 0
  updateCultivationElapsed()
  elapsedTimer = setInterval(updateCultivationElapsed, 1000)
  cultivationInterval = setInterval(() => {
    if (char.value) {
      const gain = expPerSecond.value
      char.value.exp += gain
      accumulatedExp.value += gain
    }
  }, 1000)
  syncInterval = setInterval(async () => {
    const { autoStopped } = await syncToServer()
    if (autoStopped) {
      cultivating.value = false
      clearAllIntervals()
      await characterStore.fetchCharacter()
      ui.showToast('修炼圆满 · 时辰已到，自动止息', 'info')
    }
  }, 30000)
}

async function syncToServer() {
  if (accumulatedExp.value <= 0) return { autoStopped: false }
  const toSync = Math.floor(accumulatedExp.value)
  accumulatedExp.value = 0
  try {
    const res: any = await syncCultivationExp(toSync)
    const autoStopped = res.data?.autoStopped === true
    if (autoStopped && char.value) {
      char.value.isCultivating = false
    }
    return { autoStopped: autoStopped }
  } catch { return { autoStopped: false } }
}

function triggerAvatarUpload() {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = 'image/*'
  input.onchange = async (e: any) => {
    const file = e.target?.files?.[0]
    if (!file) return
    if (file.size > 500 * 1024) {
      ui.showToast('头像文件过大，请上传小于500KB的图片', 'error')
      return
    }
    avatarUploading.value = true
    try {
      const reader = new FileReader()
      reader.onload = async (ev: any) => {
        const base64 = ev.target?.result as string
        try {
          const r: any = await uploadAvatar(base64)
          if (r.code === 0) {
            ui.showToast('头像上传成功', 'success')
            await characterStore.fetchCharacter()
          } else {
            ui.showToast(r.message || '上传失败', 'error')
          }
        } catch (e: any) {
          ui.showToast(e?.message || '上传失败', 'error')
        } finally {
          avatarUploading.value = false
        }
      }
      reader.readAsDataURL(file)
    } catch {
      avatarUploading.value = false
      ui.showToast('读取文件失败', 'error')
    }
  }
  input.click()
}

async function handleBreakthrough() {
  try {
    await syncToServer()
    await characterStore.fetchCharacter()
    const res: any = await breakthrough(breakthroughPills.value)
    await characterStore.fetchCharacter()
    if (res?.data?.success) {
      ui.showToast(`突破成功！当前：${res.data.realm}${['一','二','三','四','五','六','七','八','九'][res.data.realmLevel - 1]}重`, 'success')
      showBreakthrough.value = false
    } else {
      const penalty = res?.data?.expPenalty
      if (penalty) {
        ui.showToast(`突破失败 · 修为倒退 ${formatNumber(penalty)} · 冷却 10 秒`, 'error')
      } else {
        ui.showToast('突破失败 · 心境不稳', 'error')
      }
      startBreakthroughCooldown()
    }
  } catch (err: any) {
    ui.showToast(err?.message || '突破失败', 'error')
  }
}

function startBreakthroughCooldown() {
  if (cooldownInterval) clearInterval(cooldownInterval)
  breakthroughCooldown.value = 10
  cooldownInterval = setInterval(() => {
    breakthroughCooldown.value--
    if (breakthroughCooldown.value <= 0) {
      clearInterval(cooldownInterval)
      cooldownInterval = null
      breakthroughCooldown.value = 0
    }
  }, 1000)
}

function openBreakthroughDialog() {
  breakthroughPills.value = 0
  showBreakthrough.value = true
}

function useBreakthroughPill() {
  if (breakthroughRate.value >= 1) {
    ui.showToast('突破成功率已满', 'info')
    return
  }
  if (remainingPills.value <= breakthroughPills.value) {
    ui.showToast('突破丹不足', 'error')
    return
  }
  breakthroughPills.value++
}
</script>

<template>
  <div class="max-w-lg mx-auto h-full flex flex-col items-center justify-center gap-5">
    <!-- Main cultivation card -->
    <div class="card card-gold p-8 md:p-10 flex flex-col items-center w-full text-center relative">
      <!-- Resources - top left -->
      <div class="absolute top-4 left-4 flex flex-col gap-0.5 text-[10px] font-medium tracking-wider">
        <div class="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm"
             style="background: linear-gradient(135deg, rgba(147,197,253,0.12), rgba(147,197,253,0.06)); border: 1px solid rgba(147,197,253,0.2); color: #93c5fd;">
          <span style="color: #93c5fd80;">灵石</span>
          <span>{{ formatNumber(char?.spiritStones || 0) }}</span>
        </div>
        <div class="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm"
             style="background: linear-gradient(135deg, rgba(212,165,116,0.12), rgba(168,85,247,0.12)); border: 1px solid rgba(212,165,116,0.25);">
          <span style="color: #d4a57480;">仙玉</span>
          <span style="background: linear-gradient(90deg, #d4a574, #a855f7, #6ee7b7); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;">{{ formatNumber(char?.jade || 0) }}</span>
        </div>
      </div>
      <!-- Avatar Section -->
      <div class="flex flex-col items-center mb-6">
        <div v-if="auth.uid" class="text-[10px] text-depth-600 select-none tracking-wider leading-none mb-2">
          UID:{{ auth.uid }}
        </div>
        <div class="relative cursor-pointer group" @click="triggerAvatarUpload">
          <div class="w-24 h-24 rounded-full overflow-hidden bg-depth-800 border border-white/10 transition-opacity duration-200"
               :class="avatarUploading ? 'opacity-60' : 'group-hover:opacity-80'">
            <img v-if="char?.avatar" :src="char.avatar"
                 class="w-full h-full object-cover" alt="avatar" />
            <img v-else src="/img/logo.png"
                 class="w-full h-full object-cover" alt="default avatar" />
          </div>
          <!-- Upload hint -->
          <div class="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-white/5 border border-white/10 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
            <svg class="w-3 h-3 text-depth-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>
            </svg>
          </div>
        </div>

        <!-- Player title -->
        <div v-if="char?.activeTitleName" class="mt-3">
          <span class="text-sm font-ink font-bold" :style="titleTextStyle(char.activeTitleColor || 'none')">【{{ char.activeTitleName }}】</span>
        </div>

        <!-- Player name -->
        <h2 class="text-xl font-ink font-bold mt-1 tracking-wider"
          :class="effectOn ? effectClass : 'text-gold-400'">
          {{ char?.name || '——' }}
        </h2>

        <!-- Cultivation status -->
        <div v-if="cultivating" class="mt-1.5">
          <div class="flex items-center justify-center gap-1.5 mb-2.5">
            <span class="w-1.5 h-1.5 rounded-full bg-jade-400 animate-pulse"></span>
            <span class="text-xs text-jade-400 tracking-wider">修炼中 · +{{ expPerSecond.toFixed(0) }}/s</span>
          </div>
          <div class="flex flex-wrap justify-center gap-1.5">
            <span v-if="char?.arenaBonus"
                  class="text-[10px] px-2 py-0.5 rounded bg-gold-400/10 text-gold-400/90 border border-gold-400/20 tracking-wider">
              斩仙台 +{{ (char.arenaBonus * 100).toFixed(0) }}%
            </span>
            <span v-if="char?.sectCultivationBonus"
                  class="text-[10px] px-2 py-0.5 rounded bg-jade-400/10 text-jade-400/90 border border-jade-400/20 tracking-wider">
              灵脉 +{{ (char.sectCultivationBonus * 100).toFixed(0) }}%
            </span>
            <span v-if="char?.expBoost"
                  class="text-[10px] px-2 py-0.5 rounded bg-sky-400/10 text-sky-400/90 border border-sky-400/20 tracking-wider">
              丹药 +{{ (char.expBoost * 100).toFixed(0) }}%
            </span>
            <span v-if="char?.puDuPct"
                  class="text-[10px] px-2 py-0.5 rounded bg-jade-400/10 text-jade-400/90 border border-jade-400/20 tracking-wider">
              普渡 +{{ (char.puDuPct * 100).toFixed(0) }}%
            </span>
            <span v-if="monthlyCardStore.activeCardTier"
                  class="text-[10px] px-2 py-0.5 rounded bg-gold-400/10 text-gold-400/90 border border-gold-400/20 tracking-wider">
              {{ monthlyCardStore.activeCardTier.name }} {{ monthlyCardStore.activeCardTier.benefits.cultivationBonus }}
            </span>
          </div>
        </div>
        <div v-else-if="char?.isCultivating === false" class="mt-1.5 text-[10px] text-depth-500 tracking-wider">
          止息
        </div>
      </div>

      <!-- Realm Display -->
      <div class="mb-6 w-full">
        <div class="text-[10px] text-depth-400 tracking-[0.25em] mb-2.5 font-medium">境 界</div>
        <div class="text-4xl md:text-5xl font-bold font-ink text-gold-400 tracking-[0.08em] leading-none">
          {{ char?.realm || '——' }}
        </div>

        <!-- Sub-level dots -->
        <div class="flex items-center justify-center gap-2 mt-4">
          <div v-for="(filled, i) in levelDots" :key="i"
               class="w-[7px] h-[7px] rounded-full transition-all duration-300"
               :class="filled ? 'bg-gold-400' : 'bg-white/5'">
          </div>
        </div>
        <div class="text-[11px] mt-2 text-depth-400 tracking-wider">
          第 <span class="text-gold-400">{{ levelNames }}</span> 重
        </div>
      </div>

      <!-- Exp Bar -->
      <div class="w-full mb-6">
        <div class="flex justify-between text-[11px] text-depth-400 mb-1.5 font-medium">
          <span>修为</span>
          <span>{{ formatNumber(displayExp.current) }} / {{ formatNumber(displayExp.max) }}</span>
        </div>
        <div class="exp-bar">
          <div class="exp-bar-fill" :style="{ width: expPct + '%' }"></div>
        </div>
      </div>

      <!-- Action Buttons -->
      <div class="flex gap-3 w-full">
        <button class="btn-gold text-base flex-1 py-3 tracking-wider"
                :class="{ '!bg-jade-400/15 !border-jade-400/25 !text-jade-400': cultivating }"
                @click="toggleCult">
          <span class="flex items-center justify-center gap-2">
            <span v-if="cultivating" class="w-1.5 h-1.5 rounded-full bg-jade-400 animate-pulse"></span>
            {{ cultivating ? '止 息' : '修 炼' }}
          </span>
        </button>
        <button class="btn-primary flex-1 py-3 tracking-wider"
                :class="{ 'opacity-50 cursor-not-allowed': isOnCooldown }"
                :disabled="isOnCooldown"
                @click="openBreakthroughDialog">
          {{ isOnCooldown ? `冷却 ${breakthroughCooldown}s` : '突 破' }}
        </button>
      </div>

      <!-- Cultivation time (bottom) -->
      <div v-if="cultivating" class="text-[10px] text-depth-400 tracking-wider">
        已修炼 {{ formatCultivationTime(cultivationElapsed) }} / 最多可修炼{{ maxCultivationHours }}小时
      </div>
    </div>


    <!-- Breakthrough Dialog -->
    <Teleport to="body">
      <div v-if="showBreakthrough" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: var(--bg-modal-overlay)">
        <div class="card card-gold w-full max-w-sm mx-auto p-6 md:p-8 animate-fade-in">
          <h2 class="text-lg font-ink font-bold text-gold-400 mb-1 text-center tracking-wider">境界突破</h2>
          <div class="divider-gold mb-5"></div>
          <p class="text-depth-400 text-xs text-center mb-1">当前境界</p>
          <p class="text-gold-400 font-bold text-lg text-center mb-5 tracking-wider">{{ realmDisplay }}</p>

          <!-- Success rate -->
          <div class="text-center mb-4">
            <div class="text-xs text-depth-400 mb-1">突破成功率</div>
            <div class="text-3xl font-bold font-ink"
                 :class="breakthroughRate >= 1 ? 'text-jade-400' : breakthroughRate >= 0.5 ? 'text-gold-400' : 'text-crimson-400'">
              {{ (breakthroughRate * 100).toFixed(0) }}%
            </div>
          </div>

          <!-- Rate breakdown -->
          <div class="text-xs text-depth-400 text-center mb-4 bg-depth-700/50 rounded-lg px-4 py-2.5 space-y-1">
            <div>基础成功率: {{ ((char?.breakthroughRate ?? 0.5) * 100).toFixed(0) }}%</div>
            <div v-if="breakthroughPills > 0" class="text-gold-400">突破丹加成: +{{ (breakthroughPills * 5) }}%</div>
            <div v-if="char?.consecutiveFailures && char.consecutiveFailures > 0" class="text-orange-400">
              保底加成: +{{ char.consecutiveFailures * 10 }}%
            </div>
            <div v-else class="text-depth-500">当前无失败记录</div>
            <div v-if="isOnCooldown" class="text-red-400">
              突破冷却中 · 剩余 {{ breakthroughCooldown }} 秒
            </div>
            <div class="text-red-400/70 mt-1">失败惩罚：损失升级所需修为的 50%</div>
          </div>

          <!-- Pill usage -->
          <div class="mb-5">
            <div class="flex items-center justify-between mb-3">
              <span class="text-xs text-depth-300">突破丹 · 已用 <span class="text-gold-400">{{ breakthroughPills }}</span> 颗</span>
              <span class="text-xs text-depth-400">剩余 {{ Math.max(0, remainingPills - breakthroughPills) }} 颗</span>
            </div>
            <div v-if="breakthroughRate < 1" class="flex gap-2">
              <button class="flex-1 py-2.5 text-sm tracking-wider border border-jade-400/40 text-jade-400 rounded-lg hover:bg-jade-400/10 transition-all duration-200 disabled:opacity-30 disabled:cursor-not-allowed"
                      :disabled="remainingPills <= breakthroughPills"
                      @click="useBreakthroughPill">
                使用突破丹（+5%）
              </button>
            </div>
            <div v-else class="w-full text-center text-jade-400 text-sm py-2.5 tracking-wider bg-jade-400/5 border border-jade-400/30 rounded-lg">
              突破成功率已满 · 可进行突破
            </div>
          </div>

          <!-- Buttons -->
          <div class="flex gap-3">
            <button class="btn-gold flex-1 py-3 tracking-wider"
                    :class="{ 'opacity-50 cursor-not-allowed': isOnCooldown }"
                    :disabled="isOnCooldown"
                    @click="handleBreakthrough">
              {{ isOnCooldown ? `冷却中 ${breakthroughCooldown}s` : '突 破' }}
            </button>
            <button class="btn-secondary flex-1 py-3" @click="showBreakthrough = false">取消</button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
