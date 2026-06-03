<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useCharacterStore } from '../stores/character'
import { useUiStore } from '../stores/ui'
import { startAdventure, endAdventure, getAdventureStatus } from '../services/gameApi'
import { formatNumber } from '../utils/format'
import { QUALITY_HEX, qualityTextStyle, qBorder, getEquipImage, ITEM_QUALITIES } from '../utils/constants'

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

// 江湖传闻
const RUMORS = [
  '传闻青木林深处有一株千年灵芝，有缘者得之。',
  '云雾山中灵泉涌动，沐之可舒筋活络，修为大增。',
  '东海之滨时有异火现世，引得炼丹师趋之若鹜。',
  '古战场遗迹常有前辈遗宝出土，各路修士常往探寻。',
  '玄铁矿洞深处灵铁矿脉丰富，是打造神兵利器的必备之材。',
  '天机密令藏于秘境之中，持之可换取上古丹方。',
  '挑战书乃斩仙台必备之物，唯有勇者方能一往无前。',
  '功法残卷散落于天地之间，集齐可悟得无上功法。',
  '传闻有灵兽通人性，若得相助，常以珍宝藏药相赠。',
  '游商走遍四方，常有稀奇古怪之物出售，眼尖者可捡漏。',
  '迷路时不必惊慌，有时误入之处反而别有洞天。',
  '魔修横行之地，往往也藏有他们掠夺来的宝物。',
]
const rumorIndex = ref(Math.floor(Math.random() * RUMORS.length))

// 可获之物预览
const REWARD_PREVIEW = [
  { name: '灵铁', type: 'material', quality: '白色', label: '装备强化' },
  { name: '草药', type: 'material', quality: '绿色', label: '炼丹原料', icon: '/img/lingcao.png' },
  { name: '挑战书', type: 'item', quality: '蓝色', label: '挑战BOSS' },
  { name: '功法残卷', type: 'item', quality: '紫色', label: '抽技能' },
  { name: '天机密令', type: 'item', quality: '紫色', label: '抽丹药' },
  { name: '灵泉', type: 'item', quality: '金色', label: '灵田加速' },
  { name: '异火', type: 'item', quality: '金色', label: '炼丹加速' },
]

// Elapsed timer (1s tick for display)
let elapsedTimer: ReturnType<typeof setInterval> | null = null
// Polling timer (30s for data refresh)
let pollTimer: ReturnType<typeof setInterval> | null = null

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

// 收益概览
const totalExp = computed(() =>
  adventureLog.value.reduce((sum: number, e: any) => sum + (e.rewards?.exp || 0), 0)
)
const totalStones = computed(() =>
  adventureLog.value.reduce((sum: number, e: any) => sum + (e.rewards?.spiritStones || 0), 0)
)
const totalItems = computed(() => adventureItems.value.length)

function updateElapsed() {
  if (adventureStartedAt.value) {
    const now = Date.now()
    const diff = Math.floor((now - adventureStartedAt.value) / 1000)
    elapsed.value = Math.min(diff, 28800)
  }
}

function startTimers() {
  stopTimers()
  updateElapsed()
  elapsedTimer = setInterval(updateElapsed, 1000)
  pollTimer = setInterval(pollStatus, 15000)
}

function stopTimers() {
  if (elapsedTimer) { clearInterval(elapsedTimer); elapsedTimer = null }
  if (pollTimer) { clearInterval(pollTimer); pollTimer = null }
}

async function pollStatus() {
  if (!isAdventuring.value) return
  try {
    const res: any = await getAdventureStatus()
    const d = res.data
    if (d.isAdventuring) {
      adventureItems.value = d.adventureItems || []
      adventureLog.value = d.adventureLog || []
      if (d.adventureStartedAt) {
        adventureStartedAt.value = new Date(d.adventureStartedAt).getTime()
      }
    }
    if (d.autoStopped) {
      autoStopped.value = true
      isAdventuring.value = false
      stopTimers()
    }
  } catch { /* ignore */ }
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
      startTimers()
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
      startTimers()
      ui.showToast('踏入尘世 · 开始历练', 'success')
    }
  } catch (e: any) {
    ui.showToast(e?.message || '开始历练失败', 'error')
  }
}

async function handleEnd() {
  if (!isAdventuring.value) return
  try {
    const res: any = await endAdventure()
    if (res.code === 0) {
      isAdventuring.value = false
      stopTimers()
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
    ui.showToast(e?.message || '结束历练失败', 'error')
  }
}

onMounted(async () => {
  await characterStore.fetchCharacter()
  await loadStatus()
})

onUnmounted(() => {
  stopTimers()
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

      <!-- ===== NOT ADVENTURING ===== -->
      <div v-if="!isAdventuring" class="space-y-4 animate-fade-in">

        <!-- 江湖传闻 -->
        <div class="card relative overflow-hidden">
          <div class="absolute inset-0 opacity-[0.03] pointer-events-none"
               style="background: radial-gradient(ellipse at 50% 0%, rgba(110,231,183,0.3) 0%, transparent 60%);"></div>
          <div class="px-4 py-3 flex items-start gap-2">
            <span class="text-gold-400/50 text-sm leading-none mt-0.5">◈</span>
            <p class="text-[11px] text-depth-400 leading-relaxed italic">
              {{ RUMORS[rumorIndex] }}
            </p>
          </div>
        </div>

        <!-- 可获之物 -->
        <div class="card">
          <div class="px-4 py-3 border-b border-white/[0.04]">
            <span class="text-xs text-gold-400 font-medium tracking-wider">可 获 之 物</span>
          </div>
          <div class="px-4 py-3">
            <div class="flex flex-wrap gap-3">
              <div v-for="item in REWARD_PREVIEW" :key="item.name"
                   class="flex flex-col items-center gap-1 p-2 rounded-lg"
                   style="border: var(--border-section-strong); width: 68px;">
                <div class="w-10 h-10 rounded overflow-hidden border-2 bg-cover bg-center bg-white/[0.02]"
                     :style="{
                       ...qBorder(item.quality),
                       backgroundImage: 'url(' + (item.icon || getEquipImage(item.name)) + ')',
                     }">
                </div>
                <span class="text-[9px] text-depth-300 text-center truncate max-w-[64px]">{{ item.name }}</span>
                <span class="text-[7px] text-depth-500">{{ item.label }}</span>
              </div>
            </div>
            <p class="text-[9px] text-depth-500 text-center mt-3 leading-relaxed">
              不消耗体力 · 离线亦可累积 · 每10分钟获得一次收益
            </p>
          </div>
        </div>

        <!-- Start Button -->
        <div class="flex flex-col items-center gap-3 pt-2">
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
      </div>

      <!-- ===== ADVENTURING ===== -->
      <div v-else class="space-y-4 animate-fade-in">
        <!-- Rewards Overview -->
        <div class="card">
          <div class="px-4 py-3">
            <div class="grid grid-cols-3 gap-4 text-center">
              <div>
                <div class="text-xs text-depth-400 mb-1">修为</div>
                <div class="text-sm text-jade-400 font-medium">+{{ formatNumber(totalExp) }}</div>
              </div>
              <div>
                <div class="text-xs text-depth-400 mb-1">灵石</div>
                <div class="text-sm text-gold-400 font-medium">+{{ formatNumber(totalStones) }}</div>
              </div>
              <div>
                <div class="text-xs text-depth-400 mb-1">物品</div>
                <div class="text-sm text-depth-100 font-medium">{{ totalItems }} 件</div>
              </div>
            </div>
          </div>
        </div>

        <!-- Adventure Log -->
        <div class="card">
          <div class="px-4 py-3 border-b border-white/[0.04]">
            <span class="text-xs text-gold-400 font-medium tracking-wider">历 练 日 志</span>
          </div>
          <div v-if="adventureLog.length === 0" class="px-4 py-8 text-center">
            <span class="text-xs text-depth-500">云游伊始，静待机缘...</span>
          </div>
          <div v-else class="px-4 py-3 max-h-64 overflow-y-auto" style="scrollbar-width: thin;">
            <div v-for="(entry, idx) in adventureLog" :key="idx"
                 class="py-2 text-[11px] text-depth-400 leading-relaxed"
                 :class="idx < adventureLog.length - 1 ? 'border-b border-white/[0.03]' : ''">
              <span class="text-jade-400/60 mr-1.5">[{{ entry.timeLabel }}]</span>
              {{ entry.description }}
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
          <div v-else class="px-4 py-3">
            <div class="flex flex-wrap gap-3">
              <div v-for="(item, idx) in adventureItems" :key="idx"
                   class="flex flex-col items-center gap-1 p-2 rounded-lg cursor-pointer transition-all duration-200 hover:bg-white/[0.03]"
                   style="border: var(--border-section-strong); width: 70px;"
                   @click="ui.showToast(`${item.name}${item.quantity > 1 ? ` ×${item.quantity}` : ''}`, 'info')">
                <div class="w-10 h-10 rounded overflow-hidden border-2 relative flex items-center justify-center bg-white/[0.02] bg-cover bg-center"
                     :style="{
                       ...qBorder(item.quality || '白色'),
                       backgroundImage: 'url(' + getEquipImage(item.name) + ')',
                     }">
                  <span v-if="item.quantity > 1"
                        class="absolute top-0 right-0 text-[8px] font-bold text-depth-200 z-10 leading-none"
                        style="text-shadow: 0 0 4px rgba(0,0,0,0.8);">
                    {{ item.quantity }}
                  </span>
                </div>
                <span class="text-[9px] text-depth-300 text-center truncate max-w-[70px]">{{ item.name }}</span>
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
.card-jade {
  border-color: rgba(110, 231, 183, 0.1);
  background: var(--bg-modal-content);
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
