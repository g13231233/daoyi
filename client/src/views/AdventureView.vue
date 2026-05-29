<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useCharacterStore } from '../stores/character'
import { useUiStore } from '../stores/ui'
import { startAdventure, endAdventure, getAdventureStatus } from '../services/gameApi'
import { getSocket } from '../services/socket'
import { formatNumber } from '../utils/format'
import { QUALITY_HEX, qualityTextStyle } from '../utils/constants'

const router = useRouter()
const characterStore = useCharacterStore()
const ui = useUiStore()

// State
const isAdventuring = ref(false)
const loading = ref(true)
const adventureItems = ref<any[]>([])
const adventureLog = ref<any[]>([])
const adventureStartedAt = ref<number | null>(null)
const elapsed = ref(0)
const autoStopped = ref(false)

// Timer
let elapsedTimer: ReturnType<typeof setInterval> | null = null

const char = computed(() => characterStore.character)

const elapsedDisplay = computed(() => {
  const h = Math.floor(elapsed.value / 3600)
  const m = Math.floor((elapsed.value % 3600) / 60)
  return { h, m }
})

const isNearLimit = computed(() => elapsed.value >= 25200) // 7 hours
const isMaxReached = computed(() => elapsed.value >= 28800) // 8 hours

const statusText = computed(() => {
  if (isMaxReached.value) return '行程已满 · 物品已通过邮件送达'
  const { h, m } = elapsedDisplay.value
  return `云游中 · 已行 ${h}时${m}分 / 最多8时`
})

// Twelve time periods (时辰)
const TIME_LABELS = [
  { hour: 23, label: '子时' }, { hour: 1, label: '丑时' }, { hour: 3, label: '寅时' },
  { hour: 5, label: '卯时' }, { hour: 7, label: '辰时' }, { hour: 9, label: '巳时' },
  { hour: 11, label: '午时' }, { hour: 13, label: '未时' }, { hour: 15, label: '申时' },
  { hour: 17, label: '酉时' }, { hour: 19, label: '戌时' }, { hour: 21, label: '亥时' },
]

function getTimeLabel(date: Date): string {
  const h = date.getHours()
  for (let i = TIME_LABELS.length - 1; i >= 0; i--) {
    const tl = TIME_LABELS[i]
    if (tl.hour === 23) {
      if (h >= 23 || h < 1) return tl.label
    } else {
      const next = TIME_LABELS[i + 1] || TIME_LABELS[0]
      const endH = next.hour <= tl.hour ? next.hour + 24 : next.hour
      const curH = h < tl.hour ? h + 24 : h
      if (curH >= tl.hour && curH < endH) return tl.label
    }
  }
  return ''
}

function updateElapsed() {
  if (adventureStartedAt.value) {
    const now = Date.now()
    const diff = Math.floor((now - adventureStartedAt.value) / 1000)
    elapsed.value = Math.min(diff, 28800)
  }
}

function startTimer() {
  stopTimer()
  updateElapsed()
  elapsedTimer = setInterval(updateElapsed, 1000)
}

function stopTimer() {
  if (elapsedTimer) {
    clearInterval(elapsedTimer)
    elapsedTimer = null
  }
}

// Socket event handler
function onAdventureEvent(data: any) {
  if (!data) return
  // Add log entry at top
  if (data.logEntry) {
    adventureLog.value.unshift(data.logEntry)
    // Keep max 50 logs
    if (adventureLog.value.length > 50) {
      adventureLog.value = adventureLog.value.slice(0, 50)
    }
  }

  // Add items
  if (data.rewards?.items) {
    for (const item of data.rewards.items) {
      const existing = adventureItems.value.find(
        (i: any) => i.type === item.type && i.name === item.name
      )
      if (existing) {
        existing.quantity += item.quantity
      } else {
        adventureItems.value.push({ ...item, id: item.id || item.name })
      }
    }
  }

  // Show toast
  const parts: string[] = []
  if (data.rewards?.exp > 0) {
    parts.push(`获得 ${formatNumber(data.rewards.exp)} 修为`)
  }
  if (data.rewards?.spiritStones > 0) {
    parts.push(`获得 ${formatNumber(data.rewards.spiritStones)} 灵石`)
  }
  if (data.rewards?.items?.length) {
    for (const item of data.rewards.items) {
      parts.push(`获得 ${item.name}${item.quantity > 1 ? ` ×${item.quantity}` : ''}`)
    }
  }
  if (parts.length > 0) {
    ui.showToast(`历练中 · ${parts.join('，')}`, 'success')
  }

  // Update character stats
  if (data.rewards?.exp > 0 && char.value) {
    char.value.exp += data.rewards.exp
  }
  if (data.rewards?.spiritStones > 0 && char.value) {
    char.value.spiritStones += data.rewards.spiritStones
  }
}

async function loadStatus() {
  try {
    const res: any = await getAdventureStatus()
    const d = res.data
    if (d.isAdventuring) {
      isAdventuring.value = true
      adventureItems.value = d.adventureItems || []
      adventureLog.value = d.adventureLog || []
      if (d.adventureStartedAt) {
        adventureStartedAt.value = new Date(d.adventureStartedAt).getTime()
      }
      startTimer()
    }
    if (d.autoStopped) {
      autoStopped.value = true
      isAdventuring.value = false
    }
  } catch { /* ignore */ }
  loading.value = false
}

async function handleStart() {
  if (char.value?.isCultivating) {
    ui.showToast('正在修炼中，请先止息', 'error')
    return
  }
  if (isAdventuring.value) return
  try {
    const res: any = await startAdventure()
    if (res.code === 0) {
      isAdventuring.value = true
      autoStopped.value = false
      adventureItems.value = []
      adventureLog.value = []
      adventureStartedAt.value = Date.now()
      elapsed.value = 0
      startTimer()
      ui.showToast('踏入尘世 · 开始历练', 'success')
    }
  } catch (e: any) {
    ui.showToast(e?.response?.data?.message || '开始历练失败', 'error')
  }
}

async function handleEnd() {
  if (!isAdventuring.value) return
  try {
    const res: any = await endAdventure()
    if (res.code === 0) {
      isAdventuring.value = false
      stopTimer()
      const summary = res.data || {}
      const parts: string[] = []
      if (summary.totalExp > 0) parts.push(`修为 +${formatNumber(summary.totalExp)}`)
      if (summary.totalStones > 0) parts.push(`灵石 +${formatNumber(summary.totalStones)}`)
      if (summary.itemCount > 0) parts.push(`物品 ×${summary.itemCount}`)
      ui.showToast(`历练结束 · ${parts.join('，') || '空手而归'}`, 'success')
      adventureItems.value = []
      adventureLog.value = []
      adventureStartedAt.value = null
      elapsed.value = 0
      await characterStore.fetchCharacter()
    }
  } catch (e: any) {
    ui.showToast(e?.response?.data?.message || '结束历练失败', 'error')
  }
}

onMounted(async () => {
  await characterStore.fetchCharacter()
  await loadStatus()

  // Register socket listener
  const socket = getSocket()
  if (socket) {
    socket.on('adventure:event', onAdventureEvent)
  }
})

onUnmounted(() => {
  stopTimer()
  const socket = getSocket()
  if (socket) {
    socket.off('adventure:event', onAdventureEvent)
  }
})

function goBack() {
  router.push('/')
}
</script>

<template>
  <div class="max-w-lg mx-auto pb-6">
    <!-- Loading -->
    <div v-if="loading" class="flex items-center justify-center py-20">
      <div class="flex flex-col items-center gap-3">
        <div class="w-6 h-6 rounded-full border-2 border-jade-400/30 border-t-jade-400 animate-spin"></div>
        <span class="text-depth-400 text-sm">加载中...</span>
      </div>
    </div>

    <template v-else>
      <!-- ===== TITLE AREA ===== -->
      <div class="card card-jade p-6 md:p-8 flex flex-col items-center text-center mb-5">
        <h1 class="text-2xl font-ink font-bold tracking-[0.25em] text-jade-400 mb-2">历 练</h1>

        <!-- Status -->
        <div v-if="isAdventuring" class="flex flex-col items-center gap-1">
          <div class="flex items-center gap-1.5">
            <span class="w-1.5 h-1.5 rounded-full bg-jade-400 animate-pulse"></span>
            <span class="text-xs text-jade-400 tracking-wider">云游中</span>
          </div>
          <div class="text-xs tracking-wider mt-1"
               :class="isNearLimit ? 'text-orange-400' : 'text-depth-400'">
            {{ statusText }}
          </div>
        </div>
        <div v-else-if="autoStopped" class="text-xs text-gold-400 tracking-wider mt-1">
          行程已满 · 历练收获已通过邮件送达
        </div>
      </div>

      <!-- ===== NOT ADVENTURING: Start button ===== -->
      <div v-if="!isAdventuring" class="flex flex-col items-center gap-4 animate-fade-in">
        <!-- Description -->
        <div class="rounded-lg p-4 w-full text-center"
             style="background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.04);">
          <p class="text-xs text-depth-400 leading-relaxed">
            踏入尘世，云游四方。<br>
            随机遭遇各类事件，获得修为、灵石与宝物。<br>
            单次历练最多持续 8 小时。
          </p>
        </div>

        <button class="btn-gold text-base px-10 py-3 tracking-wider"
                :class="{ 'opacity-50 cursor-not-allowed': char?.isCultivating }"
                :disabled="char?.isCultivating"
                @click="handleStart">
          开始历练
        </button>

        <p v-if="char?.isCultivating" class="text-[10px] text-crimson-400">
          正在修炼中，无法历练
        </p>
      </div>

      <!-- ===== ADVENTURING: Active interface ===== -->
      <div v-else class="space-y-4 animate-fade-in">
        <!-- Adventure Log -->
        <div class="card relative overflow-hidden">
          <!-- Brush decoration top-left -->
          <div class="absolute top-0 left-0 w-8 h-8 opacity-10 pointer-events-none"
               style="background: radial-gradient(ellipse at 0 0, rgba(212,165,116,0.3) 0%, transparent 70%);"></div>

          <div class="px-4 py-3 border-b border-white/[0.04]">
            <span class="text-xs text-gold-400 font-medium tracking-wider">历 练 日 志</span>
          </div>

          <!-- Log entries -->
          <div v-if="adventureLog.length === 0" class="px-4 py-8 text-center">
            <span class="text-xs text-depth-500">云游伊始，静待机缘...</span>
          </div>
          <div v-else class="px-4 py-3 max-h-64 overflow-y-auto" style="scrollbar-width: thin;">
            <div v-for="(entry, idx) in adventureLog" :key="idx"
                 class="animate-fade-in py-2.5"
                 :class="idx < adventureLog.length - 1 ? 'border-b border-white/[0.03]' : ''">
              <!-- Header: time + location -->
              <div class="flex items-center gap-2 mb-1">
                <span class="text-[10px] text-jade-400 font-medium bg-jade-400/08 px-1.5 py-0.5 rounded"
                      style="background: rgba(110,231,183,0.06); border: 1px solid rgba(110,231,183,0.08);">
                  {{ entry.timeLabel || getTimeLabel(new Date(entry.timestamp)) }}
                </span>
                <span class="text-[10px] text-depth-300">{{ entry.location }}</span>
              </div>
              <!-- Title -->
              <div class="text-xs text-depth-100 font-medium mb-0.5">{{ entry.title }}</div>
              <!-- Description -->
              <div class="text-[11px] text-depth-400 leading-relaxed">{{ entry.description }}</div>
              <!-- Rewards -->
              <div v-if="entry.rewards" class="flex flex-wrap gap-2 mt-1.5">
                <span v-if="entry.rewards.exp > 0" class="text-[10px] text-jade-400">
                  修为 +{{ formatNumber(entry.rewards.exp) }}
                </span>
                <span v-if="entry.rewards.spiritStones > 0" class="text-[10px] text-gold-400">
                  灵石 +{{ formatNumber(entry.rewards.spiritStones) }}
                </span>
                <span v-for="itemName in entry.rewards.items" :key="itemName"
                      class="text-[10px] text-jade-300">
                  {{ itemName }}
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- Adventure Items -->
        <div class="card">
          <div class="px-4 py-3 border-b border-white/[0.04]">
            <span class="text-xs text-gold-400 font-medium tracking-wider">历 练 物 品 栏</span>
          </div>
          <div v-if="adventureItems.length === 0" class="px-4 py-8 text-center">
            <span class="text-xs text-depth-500">尚未获得物品</span>
          </div>
          <div v-else class="px-4 py-3 overflow-x-auto">
            <div class="flex gap-3 min-w-max pb-2">
              <div v-for="(item, idx) in adventureItems" :key="idx"
                   class="flex flex-col items-center gap-1 p-2 rounded-lg shrink-0 cursor-pointer transition-all duration-200 hover:bg-white/[0.03]"
                   style="border: 1px solid rgba(255,255,255,0.06); min-width: 70px;"
                   @click="ui.showToast(`${item.name}${item.quantity > 1 ? ` ×${item.quantity}` : ''}`, 'info')">
                <div class="w-10 h-10 rounded flex items-center justify-center border-2"
                     :style="{
                       borderColor: item.quality ? (QUALITY_HEX[item.quality] || 'rgba(255,255,255,0.15)') : 'rgba(255,255,255,0.15)',
                       background: item.quality ? (QUALITY_HEX[item.quality] + '12' || 'rgba(255,255,255,0.02)') : 'rgba(255,255,255,0.02)',
                     }">
                  <span class="text-[10px] font-bold text-center px-0.5 leading-tight truncate max-w-[90%]"
                        :style="item.quality ? qualityTextStyle(item.quality) : { color: '#d4d2ce' }">
                    {{ item.name?.charAt(0) || '?' }}
                  </span>
                </div>
                <span class="text-[9px] text-depth-300 text-center truncate max-w-[70px]">{{ item.name }}</span>
                <span v-if="item.quantity > 1" class="text-[8px] text-depth-400">×{{ item.quantity }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- End Button -->
        <div class="flex justify-center pt-2">
          <button class="btn-gold text-base px-10 py-3 tracking-wider animate-glow"
                  :class="{ 'opacity-50 cursor-not-allowed': isMaxReached }"
                  :disabled="isMaxReached"
                  @click="handleEnd">
            <span class="flex items-center gap-2">
              <span class="w-1.5 h-1.5 rounded-full bg-jade-400 animate-pulse"></span>
              结束历练
            </span>
          </button>
        </div>
        <p v-if="isMaxReached" class="text-center text-[10px] text-gold-400/70">
          历练已满8时，物品已通过邮件发送
        </p>
      </div>
    </template>
  </div>
</template>

<style scoped>
/* Override card gradient for jade variants */
.card-jade {
  border-color: rgba(110, 231, 183, 0.1);
  background: linear-gradient(160deg, rgba(17, 17, 24, 0.95) 0%, rgba(10, 10, 15, 0.98) 100%);
}
.card-jade::before {
  background: linear-gradient(180deg, transparent, rgba(110, 231, 183, 0.08), transparent);
  opacity: 0.8;
}

.animate-glow {
  animation: pulse-glow 2.5s ease-in-out infinite;
}

@keyframes pulse-glow {
  0%, 100% { box-shadow: 0 0 8px rgba(110, 231, 183, 0.06); }
  50% { box-shadow: 0 0 20px rgba(110, 231, 183, 0.12); }
}
</style>
