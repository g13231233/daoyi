<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { getQuests, claimQuest } from '../services/gameApi'
import { useUiStore } from '../stores/ui'
import { useNotificationStore } from '../stores/notification'
import { lockNav, unlockNav } from '../router'

const ui = useUiStore()

interface QuestReward {
  type: 'spiritStones' | 'exp' | 'item'
  name?: string
  quantity?: number
}

interface QuestItem {
  id: string
  title: string
  description: string
  rewards: QuestReward[]
  condition: { type: string; target: number }
  status: 'locked' | 'active' | 'completed' | 'claimed'
  progress?: number
  target?: number
}

interface QuestData {
  mainQuests: QuestItem[]
  dailyQuests: QuestItem[]
  weeklyQuests: QuestItem[]
  totalCompleted: number
  totalMainQuests: number
  dailyProgress: number
  dailyTotal: number
  weeklyProgress: number
  weeklyTotal: number
}

const loading = ref(true)
const claiming = ref<Set<string>>(new Set())
const error = ref('')
const activeTab = ref<'main' | 'daily' | 'weekly'>('main')
const data = ref<QuestData | null>(null)

async function fetchQuests() {
  try {
    const res = await getQuests()
    data.value = res.data
    // Update quest red-dot notification
    let completed = 0
    for (const list of [data.value.mainQuests, data.value.dailyQuests, data.value.weeklyQuests]) {
      completed += list.filter(q => q.status === 'completed').length
    }
    useNotificationStore().setCount('quest', completed)
  } catch (err: any) {
    error.value = err?.message || '加载任务数据失败'
  } finally {
    loading.value = false
  }
}

async function handleClaim(questId: string) {
  if (claiming.value.has(questId)) return
  claiming.value.add(questId)
  try {
    const res = await claimQuest(questId)
    if (res.code === 0) {
      ui.showToast('领取成功！', 'success')
      fetchQuests()
    } else {
      ui.showToast(res.message || '领取失败', 'error')
    }
  } catch (err: any) {
    ui.showToast(err?.message || '领取失败', 'error')
  } finally {
    claiming.value.delete(questId)
  }
}

const activeQuests = computed(() => {
  if (!data.value) return []
  switch (activeTab.value) {
    case 'main': return data.value.mainQuests
    case 'daily': return data.value.dailyQuests
    case 'weekly': return data.value.weeklyQuests
  }
})

const tabCounts = computed(() => {
  if (!data.value) return { main: '', daily: '', weekly: '' }
  const d = data.value
  return {
    main: `${d.totalCompleted}/${d.totalMainQuests}`,
    daily: `${d.dailyProgress}/${d.dailyTotal}`,
    weekly: `${d.weeklyProgress}/${d.weeklyTotal}`,
  }
})

function claimBtnText(questId: string): string {
  return claiming.value.has(questId) ? '收执中...' : '领取'
}

onMounted(() => {
  lockNav()
  fetchQuests()
})

onUnmounted(() => {
  unlockNav()
})
</script>

<template>
  <div class="h-full flex flex-col relative overflow-hidden">
    <!-- 背景云雾 -->
    <div class="absolute inset-0 pointer-events-none overflow-hidden">
      <div class="absolute -top-20 -right-20 w-80 h-80 opacity-[0.02] rounded-full" style="background: radial-gradient(circle, #6ee7b7, transparent 70%);"></div>
      <div class="absolute -bottom-20 -left-20 w-60 h-60 opacity-[0.015] rounded-full" style="background: radial-gradient(circle, #d4a574, transparent 70%);"></div>
    </div>

    <!-- ===== 顶部 ===== -->
    <div class="relative shrink-0 px-5 pt-5 pb-3">
      <!-- 标题 -->
      <div class="flex items-center justify-between mb-3">
        <div class="flex items-center gap-3">
          <div class="w-1 h-6 rounded-full" style="background: linear-gradient(180deg, #6ee7b7, #d4a574);"></div>
          <div>
            <h1 class="text-lg font-serif tracking-wider text-jade-200">修仙任务</h1>
            <p class="text-[11px] text-depth-400 tracking-wide">修行之路，步步为营</p>
          </div>
        </div>
      </div>

      <!-- 标签 -->
      <div class="flex gap-2">
        <button
          v-for="tab in ([
            { key: 'main', label: '主线', count: tabCounts.main },
            { key: 'daily', label: '每日', count: tabCounts.daily },
            { key: 'weekly', label: '每周', count: tabCounts.weekly },
          ] as const)"
          :key="tab.key"
          class="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-sm transition-all duration-200 relative"
          :class="activeTab === tab.key
            ? 'text-jade-300'
            : 'text-depth-400 hover:text-depth-200'"
          :style="activeTab === tab.key
            ? { background: 'rgba(110,231,183,0.06)', border: '1px solid rgba(110,231,183,0.15)' }
            : { border: '1px solid transparent' }"
          @click="activeTab = tab.key"
        >
          {{ tab.label }}
          <span class="text-[10px] opacity-60">({{ tab.count }})</span>
        </button>
      </div>
      <!-- 分隔线 -->
      <div class="absolute bottom-0 left-5 right-5 h-px opacity-30" style="background: linear-gradient(90deg, transparent, rgba(110,231,183,0.3), transparent);"></div>
    </div>

    <!-- ===== 内容区域 ===== -->
    <div class="flex-1 overflow-y-auto px-5 pb-5 scrollbar-thin">
      <!-- Loading -->
      <div v-if="loading" class="flex items-center justify-center h-40">
        <div class="w-5 h-5 border border-jade-400/30 border-t-jade-400 rounded-full animate-spin"></div>
      </div>

      <!-- Error -->
      <div v-else-if="error" class="flex items-center justify-center h-40">
        <span class="text-xs text-crimson-400/80">{{ error }}</span>
      </div>

      <!-- Empty -->
      <div v-else-if="!activeQuests?.length" class="flex items-center justify-center h-40">
        <span class="text-xs text-depth-400">暂无任务</span>
      </div>

      <!-- ===== 主线任务列表 ===== -->
      <div v-else-if="activeTab === 'main'" class="relative">
        <!-- 纵向连线 -->
        <div class="absolute left-[15px] top-2 bottom-2 w-px opacity-20" style="background: linear-gradient(180deg, #6ee7b7, #d4a574);"></div>

        <div v-for="(quest, idx) in activeQuests" :key="quest.id" class="relative pb-4 last:pb-0">
          <!-- 序号节点 -->
          <div class="absolute left-0 top-1 z-10">
            <div
              class="w-[30px] h-[30px] flex items-center justify-center text-[11px] font-serif transition-all duration-300"
              :class="{
                'text-depth-600': quest.status === 'locked',
                'text-jade-400': quest.status === 'active',
                'text-gold-400': quest.status === 'completed',
                'text-depth-500': quest.status === 'claimed',
              }"
              :style="{
                background: quest.status === 'locked' ? 'var(--color-depth-800)' : (quest.status === 'claimed' ? 'var(--color-depth-800)' : 'rgba(110,231,183,0.06)'),
                border: quest.status === 'locked' ? '1px solid var(--color-depth-600)' : (quest.status === 'claimed' ? '1px solid var(--color-depth-600)' : '1px solid rgba(110,231,183,0.2)'),
              }"
            >
              <template v-if="quest.status === 'claimed'">
                <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>
              </template>
              <template v-else>{{ idx + 1 }}</template>
            </div>
          </div>

          <!-- 卡片 -->
          <div
            class="ml-[42px] rounded-sm transition-all duration-300 relative overflow-hidden"
            :class="{
              'opacity-35': quest.status === 'locked',
              'opacity-70': quest.status === 'claimed',
            }"
            :style="{
              background: quest.status === 'completed'
                ? 'linear-gradient(135deg, rgba(110,231,183,0.04), rgba(212,165,116,0.02))'
                : 'var(--color-depth-800)',
              border: quest.status === 'completed'
                ? '1px solid rgba(110,231,183,0.2)'
                : '1px solid var(--color-depth-700)',
            }"
          >
            <!-- 完成光晕 -->
            <div v-if="quest.status === 'completed'" class="absolute -top-6 -right-6 w-12 h-12 opacity-10 rounded-full" style="background: radial-gradient(circle, #6ee7b7, transparent 70%);"></div>

            <div class="p-3">
              <!-- 标题行 -->
              <div class="flex items-start justify-between gap-2 mb-1.5">
                <div class="flex items-center gap-2 min-w-0">
                  <h3
                    class="text-sm font-serif truncate"
                    :class="{
                      'text-depth-500': quest.status === 'locked',
                      'text-jade-200': quest.status === 'active',
                      'text-gold-300': quest.status === 'completed',
                      'text-depth-400': quest.status === 'claimed',
                    }"
                  >{{ quest.title }}</h3>
                  <span
                    class="shrink-0 text-[10px] px-1.5 py-0.5 leading-none"
                    :style="{
                      color: quest.status === 'locked' ? 'var(--color-depth-500)' : (quest.status === 'claimed' ? 'var(--color-depth-500)' : (quest.status === 'completed' ? '#d4a574' : '#6ee7b7')),
                      border: '1px solid',
                      borderColor: quest.status === 'locked' ? 'var(--color-depth-600)' : (quest.status === 'claimed' ? 'var(--color-depth-600)' : (quest.status === 'completed' ? 'rgba(212,165,116,0.3)' : 'rgba(110,231,183,0.3)')),
                    }"
                  >
                    {{ quest.status === 'locked' ? '未至' : quest.status === 'active' ? '进行' : quest.status === 'completed' ? '可领' : '已领' }}
                  </span>
                </div>
                <!-- 领取按钮 -->
                <button
                  v-if="quest.status === 'completed'"
                  class="shrink-0 px-3 py-1 text-[11px] font-medium rounded-sm transition-all duration-200 hover:brightness-110"
                  :class="claiming.has(quest.id) ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'"
                  :disabled="claiming.has(quest.id)"
                  style="background: rgba(110,231,183,0.12); color: #6ee7b7; border: 1px solid rgba(110,231,183,0.2);"
                  @click="handleClaim(quest.id)"
                >{{ claimBtnText(quest.id) }}</button>
                <div
                  v-else-if="quest.status === 'claimed'"
                  class="shrink-0 px-3 py-1 text-[11px] text-depth-500 rounded-sm"
                  style="border: 1px solid var(--color-depth-600);"
                >已领取</div>
              </div>

              <!-- 描述 -->
              <p class="text-[11px] leading-relaxed text-depth-400 mb-2">{{ quest.description }}</p>

              <!-- 奖励 -->
              <div class="flex flex-wrap gap-1.5">
                <div
                  v-for="(r, ri) in quest.rewards"
                  :key="ri"
                  class="flex items-center gap-1 text-[10px] px-1.5 py-0.5"
                  :class="quest.status === 'locked' ? 'opacity-40' : ''"
                  :style="{
                    background: quest.status === 'locked' ? 'var(--color-depth-800)' : 'rgba(110,231,183,0.04)',
                    border: '1px solid',
                    borderColor: quest.status === 'locked' ? 'var(--color-depth-700)' : 'rgba(110,231,183,0.08)',
                    color: quest.status === 'locked' ? 'var(--color-depth-500)' : 'var(--color-depth-300)',
                  }"
                >
                  <template v-if="r.type === 'spiritStones'">
                    <span class="text-jade-400/70">◆</span>
                    <span>灵石×{{ r.quantity }}</span>
                  </template>
                  <template v-else-if="r.type === 'exp'">
                    <span class="text-gold-400/70">✦</span>
                    <span>经验×{{ r.quantity }}</span>
                  </template>
                  <template v-else-if="r.type === 'item'">
                    <span class="text-jade-400/50">◇</span>
                    <span>{{ r.name }}×{{ r.quantity }}</span>
                  </template>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- ===== 每日/每周任务 ===== -->
      <div v-else class="space-y-2.5">
        <div
          v-for="quest in activeQuests"
          :key="quest.id"
          class="rounded-sm transition-all duration-300 relative overflow-hidden"
          :class="{ 'opacity-70': quest.status === 'claimed' }"
          :style="{
            background: quest.status === 'completed'
              ? 'linear-gradient(135deg, rgba(110,231,183,0.04), rgba(212,165,116,0.02))'
              : 'var(--color-depth-800)',
            border: quest.status === 'completed'
              ? '1px solid rgba(110,231,183,0.2)'
              : quest.status === 'claimed'
                ? '1px solid var(--color-depth-700)'
                : '1px solid var(--color-depth-700)',
          }"
        >
          <div class="p-3">
            <!-- 标题行 -->
            <div class="flex items-start justify-between gap-2 mb-1.5">
              <div class="flex items-center gap-2 min-w-0">
                <h3 class="text-sm font-serif text-jade-200 truncate">{{ quest.title }}</h3>
                <span
                  class="shrink-0 text-[10px] px-1.5 py-0.5 leading-none"
                  :style="{
                    color: quest.status === 'completed' ? '#d4a574' : (quest.status === 'claimed' ? 'var(--color-depth-500)' : '#6ee7b7'),
                    border: '1px solid',
                    borderColor: quest.status === 'completed' ? 'rgba(212,165,116,0.3)' : (quest.status === 'claimed' ? 'var(--color-depth-600)' : 'rgba(110,231,183,0.3)'),
                  }"
                >
                  {{ quest.status === 'completed' ? '可领' : quest.status === 'claimed' ? '已领' : '进行' }}
                </span>
              </div>
              <button
                v-if="quest.status === 'completed'"
                class="shrink-0 px-2.5 py-1 text-[11px] font-medium rounded-sm transition-all duration-200 hover:brightness-110"
                :class="claiming.has(quest.id) ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'"
                :disabled="claiming.has(quest.id)"
                style="background: rgba(110,231,183,0.12); color: #6ee7b7; border: 1px solid rgba(110,231,183,0.2);"
                @click="handleClaim(quest.id)"
              >{{ claimBtnText(quest.id) }}</button>
              <div
                v-else-if="quest.status === 'claimed'"
                class="shrink-0 px-2.5 py-1 text-[11px] text-depth-500 rounded-sm"
                style="border: 1px solid var(--color-depth-600);"
              >已领取</div>
            </div>

            <!-- 描述 -->
            <p class="text-[11px] text-depth-400 mb-2.5">{{ quest.description }}</p>

            <!-- 进度条 -->
            <div v-if="quest.progress !== undefined && quest.target" class="mb-2.5">
              <div class="flex items-center gap-2">
                <div class="flex-1 h-1 rounded-full overflow-hidden" style="background: var(--color-depth-700);">
                  <div
                    class="h-full rounded-full transition-all duration-500"
                    :style="{
                      width: `${Math.min(100, (quest.progress / quest.target) * 100)}%`,
                      background: quest.status === 'completed'
                        ? 'linear-gradient(90deg, #6ee7b7, #d4a574)'
                        : 'linear-gradient(90deg, rgba(110,231,183,0.3), #6ee7b7)',
                    }"
                  ></div>
                </div>
                <span class="text-[10px] text-depth-400 shrink-0">{{ quest.progress }}/{{ quest.target }}</span>
              </div>
            </div>

            <!-- 奖励 -->
            <div class="flex flex-wrap gap-1.5">
              <div
                v-for="(r, ri) in quest.rewards"
                :key="ri"
                class="flex items-center gap-1 text-[10px] px-1.5 py-0.5"
                :style="{
                  background: 'rgba(110,231,183,0.04)',
                  border: '1px solid rgba(110,231,183,0.08)',
                  color: 'var(--color-depth-300)',
                }"
              >
                <template v-if="r.type === 'spiritStones'">
                  <span class="text-jade-400/70">◆</span>
                  <span>灵石×{{ r.quantity }}</span>
                </template>
                <template v-else-if="r.type === 'exp'">
                  <span class="text-gold-400/70">✦</span>
                  <span>经验×{{ r.quantity }}</span>
                </template>
                <template v-else-if="r.type === 'item'">
                  <span class="text-jade-400/50">◇</span>
                  <span>{{ r.name }}×{{ r.quantity }}</span>
                </template>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
