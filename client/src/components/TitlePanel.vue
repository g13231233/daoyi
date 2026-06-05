<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { getTitleList, activateTitle, deactivateTitle, markTitlesViewed } from '../services/gameApi'
import { useCharacterStore } from '../stores/character'
import { useUiStore } from '../stores/ui'
import { useNotificationStore } from '../stores/notification'
import { TITLE_COLORS, titleTextStyle } from '../utils/constants'

const characterStore = useCharacterStore()
const ui = useUiStore()

interface TitleEntry {
  id: string
  name: string
  description: string
  type: 'permanent' | 'timed'
  color: string
  effects: Array<{ stat: string; value: number; isPercent: boolean }>
  duration?: number
  owned: boolean
  isNew?: boolean
  isActive: boolean
  expiresAt: number | null
  obtainedAt: number | null
}

const titles = ref<TitleEntry[]>([])
const loading = ref(false)
const selectedTitle = ref<TitleEntry | null>(null)

const ownedCount = computed(() => titles.value.filter(t => t.owned).length)
const totalCount = computed(() => titles.value.length)
const progressPercent = computed(() => totalCount.value > 0 ? Math.round((ownedCount.value / totalCount.value) * 100) : 0)

const activeTitle = computed(() => titles.value.find(t => t.isActive))

const categorizedTitles = computed(() => {
  const owned: TitleEntry[] = []
  const unowned: TitleEntry[] = []
  for (const t of titles.value) {
    if (t.owned) owned.push(t)
    else unowned.push(t)
  }
  return { owned, unowned }
})

function formatTimeRemaining(expiresAt: number | null): string {
  if (!expiresAt) return '永久'
  const remaining = expiresAt - Date.now()
  if (remaining <= 0) return '已过期'
  const days = Math.floor(remaining / 86400000)
  const hours = Math.floor((remaining % 86400000) / 3600000)
  if (days > 0) return `${days}天 ${hours}小时`
  const minutes = Math.floor((remaining % 3600000) / 60000)
  return `${hours}小时 ${minutes}分`
}

function formatEffect(effect: { stat: string; value: number; isPercent: boolean }): string {
  const statNames: Record<string, string> = {
    attack: '普攻伤害',
    defense: '防御',
    hp: '气血上限',
    skill: '技能伤害',
    critRate: '暴击率',
    critDmg: '暴击伤害',
    dodge: '闪避',
    all: '全属性',
  }
  const name = statNames[effect.stat] || effect.stat
  if (effect.isPercent) return `${name}+${effect.value}%`
  return `${name}+${effect.value}`
}

function formatEffects(effects: Array<{ stat: string; value: number; isPercent: boolean }>): string {
  if (!effects || effects.length === 0) return '无属性加成'
  return effects.map(formatEffect).join('、')
}

async function loadTitles() {
  loading.value = true
  try {
    const r: any = await getTitleList()
    if (r.code === 0) {
      titles.value = r.data || []
    }
  } catch {
    // silent
  } finally {
    loading.value = false
  }
}

async function hActivate(titleId: string) {
  try {
    const r: any = await activateTitle(titleId)
    if (r.code === 0) {
      ui.showToast('称号已激活', 'success')
      await loadTitles()
      await characterStore.fetchCharacter()
    } else {
      ui.showToast(r.message || '激活失败', 'error')
    }
  } catch {
    ui.showToast('激活失败', 'error')
  }
}

async function hDeactivate() {
  try {
    const r: any = await deactivateTitle()
    if (r.code === 0) {
      ui.showToast('称号已解除', 'info')
      await loadTitles()
      await characterStore.fetchCharacter()
    }
  } catch {
    ui.showToast('解除失败', 'error')
  }
}

function selectTitle(title: TitleEntry) {
  selectedTitle.value = title
}

function closeDetail() {
  selectedTitle.value = null
}

onMounted(async () => {
  await loadTitles()
  // 标记已查看，清除红点
  await markTitlesViewed()
  useNotificationStore().setCount('title', 0)
})
</script>

<template>
  <div class="space-y-4 animate-fade-in">
    <!-- 收集进度 -->
    <div class="card card-gold p-4">
      <div class="flex items-center justify-between mb-2">
        <span class="text-xs font-bold text-depth-300 tracking-wider">收集进度</span>
        <span class="text-xs text-depth-400">{{ ownedCount }} / {{ totalCount }}</span>
      </div>
      <div class="relative h-3 rounded-sm overflow-hidden" style="background: rgba(var(--color-overlay-rgb), 0.05)">
        <div
          class="h-full rounded-sm transition-all duration-500"
          :style="{
            width: progressPercent + '%',
            background: progressPercent >= 100
              ? 'linear-gradient(90deg, #6ee7b7, #d4a574, #f472b6)'
              : 'linear-gradient(90deg, rgba(110,231,183,0.6), rgba(110,231,183,0.3))',
          }"
        ></div>
      </div>
    </div>

    <!-- 当前称号 -->
    <div class="card card-gold p-4">
      <div class="text-xs font-bold text-depth-300 tracking-wider mb-3">当前称号</div>
      <div v-if="activeTitle" class="flex items-center justify-between">
        <div>
          <span
            class="text-sm font-bold font-ink"
            :style="titleTextStyle(activeTitle.color)"
          >【{{ activeTitle.name }}】</span>
          <div class="text-[10px] text-depth-400 mt-1">
            {{ activeTitle.type === 'timed' ? '剩余 ' + formatTimeRemaining(activeTitle.expiresAt) : '永久' }}
          </div>
        </div>
        <button class="text-[10px] px-2 py-1 rounded text-depth-400 border border-white/[0.12] hover:bg-white/[0.05] transition-all duration-200"
          @click="hDeactivate">
          解除
        </button>
      </div>
      <div v-else class="text-xs text-depth-500">未激活称号</div>
    </div>

    <!-- 属性加成预览 -->
    <div v-if="activeTitle && activeTitle.effects.length > 0" class="card card-gold p-4">
      <div class="text-xs font-bold text-depth-300 tracking-wider mb-2">当前称号加成</div>
      <div class="flex flex-wrap gap-2">
        <span
          v-for="eff in activeTitle.effects"
          :key="eff.stat"
          class="inline-flex text-[10px] px-2 py-0.5 rounded"
          style="background: rgba(110,231,183,0.08); color: #6ee7b7; border: 1px solid rgba(110,231,183,0.15)"
        >
          {{ formatEffect(eff) }}
        </span>
      </div>
    </div>

    <!-- 已拥有称号 -->
    <div>
      <div class="text-xs font-bold text-depth-300 tracking-wider mb-2">已拥有称号</div>
      <div v-if="categorizedTitles.owned.length === 0" class="text-xs text-depth-500 py-2">暂无已拥有称号</div>
      <div v-else class="space-y-1">
        <div
          v-for="title in categorizedTitles.owned"
          :key="title.id"
          class="flex items-center justify-between px-3 py-2 rounded cursor-pointer transition-all duration-200"
          :class="title.isActive
            ? 'border border-jade-400/20'
            : 'hover:bg-white/[0.02] border border-transparent'"
          :style="title.isActive ? { background: 'rgba(110,231,183,0.04)' } : {}"
          @click="selectTitle(title)"
        >
          <div class="flex items-center gap-2 min-w-0">
            <span class="text-[11px]" :style="titleTextStyle(title.color)">{{ title.name }}</span>
            <span v-if="title.isNew" class="text-[8px] px-1 py-[1px] rounded font-bold"
                  style="background:#dc4c3c;color:#fff;">新</span>
            <span class="text-[9px] text-depth-500">{{ title.type === 'timed' ? '限时' : '永久' }}</span>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <span v-if="title.type === 'timed'" class="text-[9px] text-depth-400">{{ formatTimeRemaining(title.expiresAt) }}</span>
            <button
              v-if="!title.isActive"
              class="text-[9px] px-2 py-0.5 rounded text-jade-400 border border-jade-400/30 hover:bg-jade-400/10 transition-all duration-200"
              @click.stop="hActivate(title.id)"
            >
              激活
            </button>
            <span v-else class="text-[9px] text-jade-400 font-medium">已激活</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 未获得称号 -->
    <div>
      <div class="text-xs font-bold text-depth-300 tracking-wider mb-2">未获得称号</div>
      <div v-if="categorizedTitles.unowned.length === 0" class="text-xs text-depth-500 py-2">已收集全部称号</div>
      <div v-else class="space-y-1">
        <div
          v-for="title in categorizedTitles.unowned"
          :key="title.id"
          class="flex items-center justify-between px-3 py-2 rounded cursor-pointer transition-all duration-200 hover:bg-white/[0.02] border border-transparent"
          @click="selectTitle(title)"
        >
          <div class="flex items-center gap-2 min-w-0">
            <svg class="w-3 h-3 text-depth-500 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            <span class="text-[11px] text-depth-500">{{ title.name }}</span>
          </div>
          <div class="text-[9px] text-depth-500">{{ title.description }}</div>
        </div>
      </div>
    </div>

    <!-- 称号详情弹窗 -->
    <Teleport to="body">
      <div v-if="selectedTitle" class="fixed inset-0 z-50 flex items-center justify-center p-4"
           style="background: var(--bg-modal-overlay)" @click.self="closeDetail">
        <div class="w-full max-w-sm animate-fade-in overflow-hidden rounded-lg border border-white/[0.08]"
             :style="{ background: 'var(--bg-modal-content)' }" @click.stop>
          <div class="p-5">
            <div class="flex items-start justify-between mb-4">
              <div>
                <div class="text-base font-bold font-ink" :style="titleTextStyle(selectedTitle.color)">
                  【{{ selectedTitle.name }}】
                </div>
                <div class="text-[10px] text-depth-400 mt-1">{{ selectedTitle.description }}</div>
              </div>
              <button class="w-6 h-6 flex items-center justify-center text-depth-400 hover:text-depth-200" @click="closeDetail">✕</button>
            </div>

            <div class="mb-3 p-3 rounded-lg" style="background: var(--bg-section); border: var(--border-section)">
              <div class="text-[10px] font-bold tracking-wider text-depth-400 mb-2">属性加成</div>
              <div class="text-xs text-depth-200">
                {{ formatEffects(selectedTitle.effects) }}
              </div>
            </div>

            <div class="p-3 rounded-lg" style="background: var(--bg-section); border: var(--border-section)">
              <div class="text-[10px] font-bold tracking-wider text-depth-400 mb-2">时效</div>
              <div class="text-xs text-depth-200">
                {{ selectedTitle.type === 'permanent' ? '永久' : (selectedTitle.owned ? '剩余 ' + formatTimeRemaining(selectedTitle.expiresAt) : (selectedTitle.duration ? (selectedTitle.duration / 86400) + '天' : '限时')) }}
              </div>
            </div>

            <div v-if="selectedTitle.owned && !selectedTitle.isActive" class="mt-4">
              <button
                class="w-full text-xs px-4 py-2 rounded text-jade-400 border border-jade-400/30 hover:bg-jade-400/10 transition-all duration-200"
                @click="hActivate(selectedTitle.id); closeDetail()"
              >
                激活称号
              </button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
