<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useCharacterStore } from '../stores/character'
import { getAchievements, claimAchievement } from '../services/gameApi'
import { lockNav, unlockNav } from '../router'

interface AchievementData {
  id: string
  name: string
  description: string
  category: string
  tier: string
  condition: { type: string; target: number }
  rewards: { type: string; amount?: number; titleId?: string; itemType?: string; itemId?: string; quantity?: number }[]
  hidden?: boolean
  progress: number
  target: number
  completed: boolean
  claimed: boolean
  completedAt: string | null
}

interface AchievementResponse {
  achievements: AchievementData[]
  totalCompleted: number
  totalAchievements: number
  totalPoints: number
}

const TIER_LABELS: Record<string, string> = {
  bronze: '铜', silver: '银', gold: '金', jade: '玉', legendary: '传说',
}

const TIER_STYLES: Record<string, { color: string; border: string; bg: string }> = {
  bronze:  { color: '#cd7f32', border: 'rgba(205,127,50,0.25)', bg: 'rgba(205,127,50,0.08)' },
  silver:  { color: '#a0a0b0', border: 'rgba(160,160,176,0.25)', bg: 'rgba(160,160,176,0.08)' },
  gold:    { color: '#ffd700', border: 'rgba(255,215,0,0.25)', bg: 'rgba(255,215,0,0.08)' },
  jade:    { color: '#00e5a0', border: 'rgba(0,229,160,0.25)', bg: 'rgba(0,229,160,0.08)' },
  legendary: { color: '#ff6b35', border: 'rgba(255,107,53,0.25)', bg: 'rgba(255,107,53,0.08)' },
}

const CATEGORY_LABELS: Record<string, string> = {
  combat: '战斗', growth: '成长', equipment: '装备', skills: '功法',
  alchemy: '炼丹', farming: '灵田', social: '社交', exploration: '探索', collection: '收集',
}

const CATEGORY_SYMBOLS: Record<string, string> = {
  combat: '剑', growth: '阶', equipment: '甲', skills: '卷',
  alchemy: '鼎', farming: '草', social: '缘', exploration: '履', collection: '藏',
}

const CATEGORY_ORDER = ['combat', 'growth', 'equipment', 'skills', 'alchemy', 'farming', 'social', 'exploration', 'collection']

const characterStore = useCharacterStore()
const achievementData = ref<AchievementResponse | null>(null)
const loading = ref(true)
const claiming = ref<Set<string>>(new Set())
const activeCategory = ref('combat')
const notify = ref('')
const notifyType = ref<'success' | 'error'>('success')

async function loadAchievements() {
  loading.value = true
  try {
    const res = await getAchievements()
    achievementData.value = res.data
  } catch (e) {
    console.error('加载成就失败', e)
  } finally {
    loading.value = false
  }
}

async function handleClaim(achievementId: string) {
  if (claiming.value.has(achievementId)) return
  claiming.value.add(achievementId)
  try {
    await claimAchievement(achievementId)
    await loadAchievements()
    characterStore.fetchCharacter()
    showNotify('领取成功', 'success')
  } catch (e: any) {
    showNotify(e.response?.data?.message || '领取失败', 'error')
  } finally {
    claiming.value.delete(achievementId)
  }
}

function showNotify(msg: string, type: 'success' | 'error' = 'success') {
  notify.value = msg
  notifyType.value = type
  setTimeout(() => { notify.value = '' }, 2000)
}

const categories = computed(() => {
  if (!achievementData.value) return []
  const cats = new Map<string, { total: number; completed: number }>()
  for (const a of achievementData.value.achievements) {
    if (a.hidden && !a.completed) continue
    const c = cats.get(a.category) || { total: 0, completed: 0 }
    c.total++
    if (a.completed) c.completed++
    cats.set(a.category, c)
  }
  return CATEGORY_ORDER.filter(c => cats.has(c)).map(c => ({
    id: c,
    label: CATEGORY_LABELS[c] || c,
    symbol: CATEGORY_SYMBOLS[c] || '·',
    total: cats.get(c)!.total,
    completed: cats.get(c)!.completed,
  }))
})

const currentAchievements = computed(() => {
  if (!achievementData.value) return []
  return achievementData.value.achievements
    .filter(a => {
      if (a.hidden && !a.completed) return false
      return a.category === activeCategory.value
    })
    .sort((a, b) => {
      const aScore = a.completed && !a.claimed ? 0 : a.completed && a.claimed ? 2 : 1
      const bScore = b.completed && !b.claimed ? 0 : b.completed && b.claimed ? 2 : 1
      return aScore - bScore
    })
})

function progressPercent(a: AchievementData): number {
  if (a.target <= 0) return 0
  return Math.min(100, Math.round((a.progress / a.target) * 100))
}

function rewardLabel(r: any): string {
  switch (r.type) {
    case 'spiritStones': return `灵石 ×${r.amount}`
    case 'exp': return `修为 ×${r.amount?.toLocaleString()}`
    case 'title': return `称号 · ${r.titleId}`
    case 'item': return `${r.itemId || ''} ×${r.quantity || 1}`
    default: return ''
  }
}

function rewardIcon(r: any): string {
  switch (r.type) {
    case 'spiritStones': return '💰'
    case 'exp': return '✦'
    case 'title': return '印'
    case 'item': return '物'
    default: return '·'
  }
}

onMounted(() => {
  lockNav()
  loadAchievements()
})

onBeforeUnmount(() => {
  unlockNav()
})
</script>

<template>
  <div class="max-w-4xl mx-auto space-y-6 pb-6">
    <!-- 墨韵通知 -->
    <Teleport to="body">
      <transition name="notify-fade">
        <div
          v-if="notify"
          class="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-6 py-2.5 text-sm"
          :style="{
            background: notifyType === 'success'
              ? 'rgba(110,231,183,0.1)'
              : 'rgba(220,76,60,0.1)',
            border: '1px solid ' + (notifyType === 'success'
              ? 'rgba(110,231,183,0.2)'
              : 'rgba(220,76,60,0.2)'),
            color: notifyType === 'success' ? '#6ee7b7' : '#ef4444',
          }"
        >
          <span class="mr-2">{{ notifyType === 'success' ? '✦' : '✧' }}</span>
          {{ notify }}
        </div>
      </transition>
    </Teleport>

    <!-- Header 卷首 -->
    <div class="flex items-center justify-between animate-fade-in">
      <div>
        <h1 class="text-xl font-ink font-bold" style="color: #d4a574; letter-spacing: 0.15em;">
          修行录
        </h1>
        <div class="ink-divider mt-2 w-48" />
        <p class="text-xs mt-1.5" style="color: #7c7974;">记录修行路上的每一道足迹</p>
      </div>
      <div
        v-if="achievementData"
        class="flex items-center gap-2 px-4 py-1.5"
        style="
          background: rgba(212,165,116,0.06);
          border: 1px solid rgba(212,165,116,0.1);
        "
      >
        <span style="color: #d4a574; font-size: 13px; font-weight: 700;">{{ achievementData.totalCompleted }}</span>
        <span style="color: #565350; font-size: 11px;">/ {{ achievementData.totalAchievements }}</span>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="flex justify-center py-20">
      <div class="flex flex-col items-center gap-3">
        <div style="width: 24px; height: 24px; border: 2px solid rgba(212,165,116,0.1); border-top-color: #d4a574; border-radius: 50%; animation: spin 0.8s linear infinite;" />
        <span class="text-xs" style="color: #7c7974;">载入中...</span>
      </div>
    </div>

    <template v-if="!loading && achievementData">
      <!-- 分类标签 · 墨印 -->
      <div class="flex flex-wrap gap-1.5">
        <button
          v-for="cat in categories"
          :key="cat.id"
          @click="activeCategory = cat.id"
          class="transition-all duration-200"
          :style="{
            padding: '6px 14px',
            fontSize: '11px',
            letterSpacing: '0.05em',
            background: activeCategory === cat.id
              ? 'rgba(212,165,116,0.08)'
              : 'transparent',
            border: '1px solid ' + (activeCategory === cat.id
              ? 'rgba(212,165,116,0.2)'
              : 'rgba(var(--color-overlay-rgb), 0.04)'),
            color: activeCategory === cat.id ? '#d4a574' : '#565350',
          }"
        >
          <span class="mr-1.5 inline-block text-[10px] opacity-70">{{ cat.symbol }}</span>
          <span>{{ cat.label }}</span>
          <span style="font-size: 9px; margin-left: 6px; opacity: 0.5;">{{ cat.completed }}/{{ cat.total }}</span>
        </button>
      </div>

      <!-- 成就列表 · 古卷 -->
      <div class="grid gap-2.5">
        <div
          v-for="(a, idx) in currentAchievements"
          :key="a.id"
          class="card animate-fade-in"
          :style="{
            animationDelay: (idx * 0.03) + 's',
            borderColor: a.completed && !a.claimed
              ? 'rgba(110,231,183,0.15)'
              : undefined,
          }"
        >
          <!-- 左侧品阶色标 -->
          <div
            v-if="a.tier !== 'bronze'"
            class="absolute left-0 top-3 bottom-3 w-0.5"
            :style="{
              background: 'linear-gradient(180deg, transparent, ' + TIER_STYLES[a.tier]?.color + ', transparent)',
              opacity: 0.4,
            }"
          />

          <div class="p-4">
            <div class="flex items-start justify-between gap-4">
              <!-- 左侧：信息 -->
              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-2.5 mb-1.5">
                  <!-- 品阶印章 -->
                  <span
                    class="text-[9px] font-bold tracking-wider px-2 py-0.5"
                    :style="{
                      color: TIER_STYLES[a.tier]?.color || '#a8a5a0',
                      background: TIER_STYLES[a.tier]?.bg || 'rgba(var(--color-overlay-rgb), 0.03)',
                      border: '1px solid ' + (TIER_STYLES[a.tier]?.border || 'rgba(var(--color-overlay-rgb), 0.06)'),
                    }"
                  >
                    {{ TIER_LABELS[a.tier] || a.tier }}
                  </span>
                  <h3
                    class="text-sm font-medium truncate"
                    :style="{ color: a.completed ? '#6ee7b7' : '#d4d2ce' }"
                  >
                    {{ a.name }}
                  </h3>
                  <!-- 已领取印 -->
                  <span
                    v-if="a.completed && a.claimed"
                    class="text-[9px] px-1.5 py-0.5"
                    style="color: rgba(110,231,183,0.4); border: 1px solid rgba(110,231,183,0.1);"
                  >已录</span>
                </div>
                <p class="text-xs mb-2.5" style="color: #7c7974;">{{ a.description }}</p>

                <!-- 灵蕴进度条 -->
                <div class="flex items-center gap-2">
                  <div class="flex-1 h-1.5" style="background: rgba(var(--color-overlay-rgb), 0.04);">
                    <div
                      class="h-full transition-all duration-500"
                      :style="{
                        width: progressPercent(a) + '%',
                        background: a.completed
                          ? 'linear-gradient(90deg, #34d399, #6ee7b7)'
                          : 'linear-gradient(90deg, rgba(110,231,183,0.2), rgba(110,231,183,0.35))',
                      }"
                    />
                  </div>
                  <span class="text-[11px] shrink-0" style="color: #7c7974; min-width: 64px; text-align: right;">
                    <span :style="{ color: a.completed ? '#6ee7b7' : '#a8a5a0' }">{{ a.progress }}</span>
                    <span style="color: #565350;">/{{ a.target }}</span>
                  </span>
                </div>
              </div>

              <!-- 右侧：奖励 + 领取 -->
              <div class="flex flex-col items-end gap-2 shrink-0">
                <!-- 奖励 -->
                <div class="flex flex-col items-end gap-0.5">
                  <span class="text-[9px]" style="color: #565350;">奖</span>
                  <div
                    v-for="(r, ri) in a.rewards"
                    :key="ri"
                    class="text-[10px] leading-relaxed"
                    :style="{
                      color: r.type === 'spiritStones' ? '#d4a574' : r.type === 'exp' ? '#6ee7b7' : '#a8a5a0',
                    }"
                  >
                    <span style="opacity: 0.6; margin-right: 2px;">{{ rewardIcon(r) }}</span>
                    {{ rewardLabel(r) }}
                  </div>
                </div>

                <!-- 领取 -->
                <button
                  v-if="a.completed && !a.claimed"
                  @click="handleClaim(a.id)"
                  :disabled="claiming.has(a.id)"
                  class="btn-primary btn-sm text-[10px]"
                  style="min-width: 52px; text-align: center;"
                >
                  {{ claiming.has(a.id) ? '···' : '领取' }}
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- 空状态 -->
        <div
          v-if="currentAchievements.length === 0"
          class="text-center py-16"
          style="color: #565350;"
        >
          <div class="text-2xl mb-3 opacity-20" style="font-family: serif; letter-spacing: 0.2em;">空</div>
          <p class="text-sm" style="color: #565350;">此卷暂无修行记录</p>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.notify-fade-enter-active,
.notify-fade-leave-active {
  transition: all 0.25s ease;
}
.notify-fade-enter-from {
  opacity: 0;
  transform: translate(-50%, -8px);
}
.notify-fade-leave-to {
  opacity: 0;
  transform: translate(-50%, -8px);
}

@keyframes spin {
  to { transform: rotate(360deg); }
}
</style>
