<script setup lang="ts">
import { ref, onMounted, computed, watch } from 'vue'
import { getDailyCheckinStatus, dailySignIn, dailyMakeup } from '../services/gameApi'
import { useCharacterStore } from '../stores/character'
import { useUiStore } from '../stores/ui'
import { useNotificationStore } from '../stores/notification'
import { DAILY_CHECKIN_REWARDS, CHECKIN_TOTAL_DAYS, MAX_MAKEUP_PER_MONTH } from '../utils/constants'

const props = defineProps<{ visible: boolean }>()
const emit = defineEmits<{ close: [] }>()

const characterStore = useCharacterStore()
const ui = useUiStore()
const notif = useNotificationStore()

const loading = ref(false)
const signingIn = ref(false)
const status = ref<any>(null)

const allRewards = DAILY_CHECKIN_REWARDS

const makeupCost = computed(() => {
  if (!status.value) return 50
  return 50 + status.value.makeupCount * 50
})

const makeupLeft = computed(() => {
  if (!status.value) return MAX_MAKEUP_PER_MONTH
  return MAX_MAKEUP_PER_MONTH - status.value.makeupCount
})

// 基于东八区（中国时区）计算当天日期
const todayNum = new Date(Date.now() + 8 * 60 * 60 * 1000).getUTCDate()

async function loadStatus() {
  loading.value = true
  try {
    const r = await getDailyCheckinStatus()
    if (r.code === 0) status.value = r.data
  } finally {
    loading.value = false
  }
}

async function handleSignIn() {
  if (signingIn.value) return
  signingIn.value = true
  try {
    const r = await dailySignIn()
    ui.showToast(`签到成功！获得：${r.data.reward.description}`, 'success')
    await characterStore.fetchCharacter()
    await loadStatus()
  } catch (e: any) {
    ui.showToast(e?.message || '签到失败', 'error')
  } finally {
    signingIn.value = false
  }
}

async function handleMakeup(day: number) {
  if (signingIn.value) return
  const cost = makeupCost.value
  const ok = window.confirm(`消耗 ${cost} 灵石补签第 ${day} 天？`)
  if (!ok) return
  signingIn.value = true
  try {
    const r = await dailyMakeup(day)
    ui.showToast(`补签成功！消耗${r.data.cost}灵石，获得${r.data.reward.description}`, 'success')
    await characterStore.fetchCharacter()
    await loadStatus()
  } catch (e: any) {
    ui.showToast(e?.message || '补签失败', 'error')
  } finally {
    signingIn.value = false
  }
}

function getRewardByDay(day: number) {
  return allRewards.find(r => r.day === day)
}

function getCellStatus(day: number): string {
  if (!status.value) return 'future'
  const rec = status.value.records.find((r: any) => r.day === day)
  if (!rec) return 'future'
  if (rec.rewarded && rec.makeup) return 'makeup'
  if (rec.rewarded) return 'claimed'
  if (day === todayNum) return 'today'
  // 首次签到用户，今天之前的日子不算"错过"，显示为未开放
  if (day < todayNum && !status.value.isFirstEver) return 'missed'
  return 'future'
}

function handleCellClick(day: number) {
  const st = getCellStatus(day)
  if (st === 'today') {
    handleSignIn()
  } else if (st === 'missed') {
    if (makeupLeft.value <= 0) {
      ui.showToast('本月补签次数已达上限', 'error')
      return
    }
    handleMakeup(day)
  }
}

function getCellStyle(day: number) {
  const st = getCellStatus(day)
  const base = '1px solid '
  switch (st) {
    case 'claimed':
      return { border: base + 'rgba(110,231,183,0.15)', background: 'rgba(110,231,183,0.04)' }
    case 'makeup':
      return { border: base + 'rgba(212,165,116,0.15)', background: 'rgba(212,165,116,0.04)' }
    case 'today':
      return { border: base + 'rgba(110,231,183,0.3)', background: 'rgba(110,231,183,0.06)', boxShadow: '0 0 12px rgba(110,231,183,0.04)' }
    case 'missed':
      return { border: base + 'rgba(212,165,116,0.2)', background: 'rgba(212,165,116,0.03)' }
    default:
      return { border: base + 'rgba(255,255,255,0.03)', background: 'rgba(255,255,255,0.01)' }
  }
}

function getQualityColor(quality?: string): string {
  const map: Record<string, string> = {
    '白色': '#cccccc',
    '绿色': '#4ade80',
    '蓝色': '#60a5fa',
    '紫色': '#c084fc',
    '金色': '#fbbf24',
    '红色': '#f87171',
    '彩色': '#ff7eb3',
  }
  return map[quality || ''] || '#cccccc'
}

const cellAnimations = ['animate-fade-in', 'animate-fade-in-d1', 'animate-fade-in-d2', 'animate-fade-in-d3', 'animate-fade-in-d4']

onMounted(() => { if (props.visible) loadStatus() })
watch(() => props.visible, v => {
  if (v) {
    notif.setCount('checkin', 0)
    loadStatus()
  }
})
</script>

<template>
  <Teleport to="body">
    <div v-if="visible" class="fixed inset-0 z-50 flex items-center justify-center p-4" @click.self="emit('close')">
      <div class="absolute inset-0" style="background:var(--bg-overlay);"></div>

      <div class="relative w-[660px] max-w-full animate-fade-in flex flex-col overflow-hidden"
           style="background:var(--bg-modal-content);border:1px solid rgba(110,231,183,0.08);border-radius:0;max-height:min(90vh,720px);box-shadow:0 0 40px rgba(110,231,183,0.03),0 8px 32px rgba(0,0,0,0.3);">

        <!-- Decorative top bar -->
        <div class="absolute top-0 left-0 right-0 h-px"
             style="background:linear-gradient(90deg,transparent,rgba(110,231,183,0.2),rgba(212,165,116,0.15),rgba(110,231,183,0.2),transparent);"></div>

        <!-- ===== Header with ink-wash ornament ===== -->
        <div class="relative flex items-center justify-between px-6 py-4 shrink-0">
          <!-- Corner ornaments -->
          <div class="absolute top-0 left-0 w-12 h-12 pointer-events-none opacity-30"
               style="background:linear-gradient(135deg,rgba(110,231,183,0.15) 0%,transparent 60%);"></div>
          <div class="absolute top-0 right-0 w-12 h-12 pointer-events-none opacity-30"
               style="background:linear-gradient(225deg,rgba(212,165,116,0.1) 0%,transparent 60%);"></div>

          <div class="flex items-center gap-3">
            <!-- Calendar jade icon -->
            <div class="w-8 h-8 flex items-center justify-center"
                 style="border:1px solid rgba(110,231,183,0.15);background:rgba(110,231,183,0.04);">
              <svg class="w-4 h-4 text-jade-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2"/>
                <line x1="3" y1="10" x2="21" y2="10"/>
                <line x1="8" y1="2" x2="8" y2="6"/>
                <line x1="16" y1="2" x2="16" y2="6"/>
                <path d="M12 14l-2 2 2 2 2-2-2-2z"/>
              </svg>
            </div>
            <div>
              <span class="text-base font-bold tracking-[0.12em] text-jade-400" style="font-family:var(--font-title);">每日签到</span>
              <span class="ml-2 text-[10px] text-depth-400 tracking-wider">{{ status?.month || '' }}</span>
            </div>
          </div>
          <button class="w-7 h-7 flex items-center justify-center text-depth-400 hover:text-depth-200 transition-colors duration-200"
                  style="border:1px solid transparent;hover:border-color:rgba(255,255,255,0.06);" @click="emit('close')">
            <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>

        <!-- Ink divider -->
        <div class="mx-6" style="height:1px;background:linear-gradient(90deg,transparent,rgba(110,231,183,0.08),rgba(212,165,116,0.06),transparent);"></div>

        <!-- ===== Stats Cards ===== -->
        <div class="grid grid-cols-3 gap-3 px-6 pt-4 pb-3 shrink-0">
          <div class="flex flex-col items-center py-3 px-2"
               style="border:1px solid rgba(110,231,183,0.06);background:rgba(110,231,183,0.02);">
            <span class="text-[9px] tracking-[0.15em] text-depth-400 uppercase">连续签到</span>
            <span class="text-xl font-bold mt-1 text-jade-400" style="font-family:var(--font-title);letter-spacing:0.04em;">
              {{ status?.currentStreak ?? 0 }}<span class="text-xs text-jade-400/60 ml-0.5">天</span>
            </span>
            <!-- Mini streak bar -->
            <div class="w-full max-w-[80px] h-0.5 mt-1.5 rounded-full overflow-hidden" style="background:rgba(255,255,255,0.04);">
              <div class="h-full rounded-full transition-all duration-500"
                   :style="{ width: Math.min(100, ((status?.currentStreak ?? 0) / 30) * 100) + '%', background: 'linear-gradient(90deg, rgba(110,231,183,0.3), rgba(110,231,183,0.6))' }">
              </div>
            </div>
          </div>
          <div class="flex flex-col items-center py-3 px-2"
               style="border:1px solid rgba(212,165,116,0.06);background:rgba(212,165,116,0.02);">
            <span class="text-[9px] tracking-[0.15em] text-depth-400 uppercase">累计签到</span>
            <span class="text-xl font-bold mt-1 text-gold-400" style="font-family:var(--font-title);letter-spacing:0.04em;">
              {{ status?.totalDays ?? 0 }}<span class="text-xs text-gold-400/60 ml-0.5">天</span>
            </span>
            <div class="w-full max-w-[80px] h-0.5 mt-1.5 rounded-full overflow-hidden" style="background:rgba(255,255,255,0.04);">
              <div class="h-full rounded-full transition-all duration-500"
                   :style="{ width: Math.min(100, ((status?.totalDays ?? 0) / 365) * 100) + '%', background: 'linear-gradient(90deg, rgba(212,165,116,0.3), rgba(212,165,116,0.6))' }">
              </div>
            </div>
          </div>
          <div class="flex flex-col items-center py-3 px-2"
               style="border:1px solid rgba(220,76,60,0.06);background:rgba(220,76,60,0.02);">
            <span class="text-[9px] tracking-[0.15em] text-depth-400 uppercase">本月补签</span>
            <span class="text-xl font-bold mt-1 text-crimson-400" style="font-family:var(--font-title);letter-spacing:0.04em;">
              {{ status?.makeupCount ?? 0 }}<span class="text-xs text-crimson-400/60 mx-0.5">/</span>{{ MAX_MAKEUP_PER_MONTH }}
            </span>
            <div class="w-full max-w-[80px] h-0.5 mt-1.5 rounded-full overflow-hidden" style="background:rgba(255,255,255,0.04);">
              <div class="h-full rounded-full transition-all duration-500"
                   :style="{ width: Math.min(100, ((status?.makeupCount ?? 0) / MAX_MAKEUP_PER_MONTH) * 100) + '%', background: 'linear-gradient(90deg, rgba(220,76,60,0.3), rgba(220,76,60,0.6))' }">
              </div>
            </div>
          </div>
        </div>

        <!-- ===== Legend ===== -->
        <div class="flex items-center justify-center gap-5 px-6 py-2 text-[10px] text-depth-400 shrink-0 flex-wrap">
          <span class="flex items-center gap-1.5">
            <span class="w-2 h-2" style="background:rgba(110,231,183,0.5);"></span>已签到
          </span>
          <span class="flex items-center gap-1.5">
            <span class="w-2 h-2" style="background:rgba(212,165,116,0.5);"></span>补签
          </span>
          <span class="flex items-center gap-1.5">
            <span class="w-2 h-2" style="background:rgba(110,231,183,0.3);box-shadow:0 0 4px rgba(110,231,183,0.3);"></span>今日
          </span>
          <span class="flex items-center gap-1.5">
            <span class="w-2 h-2" style="background:rgba(212,165,116,0.25);border:1px solid rgba(212,165,116,0.4);"></span>可补签
          </span>
          <span class="flex items-center gap-1.5">
            <span class="w-2 h-2" style="background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.06);"></span>未开放
          </span>
        </div>

        <!-- ===== Calendar Grid ===== -->
        <div class="flex-1 overflow-y-auto min-h-0 scroll-container px-6 pb-2">
          <div v-if="loading && !status" class="flex items-center justify-center h-40">
            <span class="text-depth-400 text-xs tracking-wider animate-breathe">载入中...</span>
          </div>
          <div v-else class="grid grid-cols-5 gap-2.5 pt-1 pb-3">
            <div v-for="(day, idx) in CHECKIN_TOTAL_DAYS" :key="day"
                 class="relative group transition-all duration-200 select-none min-h-[72px] flex flex-col items-center justify-center py-1.5 px-1"
                 :class="{
                   'cursor-pointer': getCellStatus(day) === 'today' || getCellStatus(day) === 'missed',
                   'cursor-default': getCellStatus(day) === 'claimed' || getCellStatus(day) === 'makeup' || getCellStatus(day) === 'future',
                   [cellAnimations[idx % 5]]: true,
                 }"
                 :style="getCellStyle(day)"
                 @click="handleCellClick(day)">

              <!-- Day number -->
              <span class="text-[10px] font-bold leading-none mb-1.5 tracking-wider"
                    :class="{
                      'text-jade-300': getCellStatus(day) === 'claimed',
                      'text-gold-300': getCellStatus(day) === 'makeup',
                      'text-jade-400': getCellStatus(day) === 'today',
                      'text-gold-400': getCellStatus(day) === 'missed',
                      'text-depth-400': getCellStatus(day) === 'future',
                    }">{{ String(day).padStart(2, '0') }}</span>

              <!-- Reward -->
              <div class="flex flex-col items-center justify-center min-h-[1.8rem]">
                <span v-if="getCellStatus(day) !== 'future'"
                      class="text-[9px] leading-tight text-center font-medium"
                      :style="{ color: getQualityColor(getRewardByDay(day)?.quality) || 'var(--color-depth-300)' }">
                  {{ getRewardByDay(day)?.description }}
                </span>
                <span v-else class="text-[9px] leading-tight text-center text-depth-500">
                  {{ getRewardByDay(day)?.description }}
                </span>
              </div>

              <!-- Status badge -->
              <div class="mt-1.5">
                <span v-if="getCellStatus(day) === 'claimed'"
                      class="inline-flex items-center gap-0.5 text-[8px] px-1.5 py-0.5"
                      style="background:rgba(110,231,183,0.08);color:rgba(110,231,183,0.7);letter-spacing:0.05em;">
                  <svg class="w-2 h-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>
                  已签
                </span>
                <span v-else-if="getCellStatus(day) === 'makeup'"
                      class="inline-flex items-center gap-0.5 text-[8px] px-1.5 py-0.5"
                      style="background:rgba(212,165,116,0.08);color:rgba(212,165,116,0.7);letter-spacing:0.05em;">
                  <svg class="w-2 h-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                  补签
                </span>
                <span v-else-if="getCellStatus(day) === 'today'"
                      class="inline-flex items-center text-[8px] font-bold px-1.5 py-0.5"
                      style="background:rgba(110,231,183,0.1);color:var(--color-jade-400);letter-spacing:0.05em;">
                  签到
                </span>
                <span v-else-if="getCellStatus(day) === 'missed'"
                      class="inline-flex items-center text-[8px] font-bold px-1.5 py-0.5"
                      style="background:rgba(212,165,116,0.08);color:var(--color-gold-400);letter-spacing:0.05em;">
                  补签
                </span>
                <span v-else class="inline-flex items-center text-[8px] text-depth-500">--</span>
              </div>
            </div>
          </div>
        </div>

        <!-- ===== Footer ===== -->
        <div class="shrink-0">
          <div class="mx-6" style="height:1px;background:linear-gradient(90deg,transparent,rgba(110,231,183,0.06),rgba(212,165,116,0.04),transparent);"></div>
          <div class="flex items-center justify-between px-6 py-3">
            <span class="text-[10px] text-depth-400">
              可补签 <span class="text-gold-400 font-bold">{{ makeupLeft }}</span> 次 ·
              消耗 <span class="text-crimson-400 font-bold">{{ makeupCost }}</span> 灵石/次
            </span>
            <span class="text-[10px] text-depth-500 tracking-wider">满30日 · 赠彩色功法</span>
          </div>
        </div>

        <!-- Decorative bottom bar -->
        <div class="absolute bottom-0 left-0 right-0 h-px"
             style="background:linear-gradient(90deg,transparent,rgba(212,165,116,0.1),rgba(110,231,183,0.08),transparent);"></div>
      </div>
    </div>
  </Teleport>
</template>
