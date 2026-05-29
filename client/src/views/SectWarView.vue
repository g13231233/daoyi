<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useUiStore } from '../stores/ui'
import {
  getMySect, getSectWarStatus, signupSectWar, getSectLeaderboard,
} from '../services/gameApi'

const router = useRouter()
const ui = useUiStore()

const loading = ref(true)
const sectId = ref('')
const warStatus: any = ref({ status: 'idle' })
const leaderboard: any[] = ref([])
const signingUp = ref(false)

onMounted(async () => {
  await loadData()
})

async function loadData() {
  loading.value = true
  try {
    const res: any = await getMySect()
    if (!res.data?.inSect) {
      ui.showToast('未加入宗门', 'error')
      router.push('/sect')
      return
    }
    sectId.value = res.data.sect._id
    await Promise.all([loadWarStatus(), loadLeaderboard()])
  } catch (e: any) {
    ui.showToast(e?.response?.data?.message || '加载失败', 'error')
  } finally {
    loading.value = false
  }
}

async function loadWarStatus() {
  try {
    const res: any = await getSectWarStatus(sectId.value)
    warStatus.value = res.data || { status: 'idle' }
  } catch { /* ignore */ }
}

async function loadLeaderboard() {
  try {
    const res: any = await getSectLeaderboard()
    leaderboard.value = res.data || []
  } catch { /* ignore */ }
}

async function handleSignup() {
  if (!sectId.value || signingUp.value) return
  signingUp.value = true
  try {
    await signupSectWar(sectId.value)
    ui.showToast('报名成功，等待周六匹配', 'success')
    await loadWarStatus()
  } catch (e: any) {
    ui.showToast(e?.response?.data?.message || '报名失败', 'error')
  } finally {
    signingUp.value = false
  }
}

function statusLabel(status: string) {
  const map: Record<string, string> = {
    idle: '未报名',
    signup: '报名中',
    matched: '已匹配',
    preparing: '备战中',
    fighting: '战斗中',
    settled: '已结算',
  }
  return map[status] || status
}
</script>

<template>
  <div class="max-w-3xl mx-auto h-full overflow-y-auto px-4 py-6">
    <div v-if="loading" class="flex items-center justify-center h-full">
      <div class="text-depth-400 text-sm animate-pulse">加载中...</div>
    </div>

    <div v-else>
      <!-- Back -->
      <button class="text-xs text-depth-400 hover:text-depth-200 mb-4" @click="router.push('/sect')">
        ← 返回宗门
      </button>

      <!-- War status -->
      <div class="card p-6 mb-4">
        <h1 class="text-xl font-ink font-bold text-gold-400 tracking-[0.1em] mb-4">宗门战</h1>

        <div class="flex items-center justify-between mb-4">
          <div>
            <div class="text-xs text-depth-400 mb-1">当前状态</div>
            <div class="text-lg font-ink text-jade-400">{{ statusLabel(warStatus?.status || 'idle') }}</div>
          </div>
          <div class="text-right">
            <div class="text-xs text-depth-400 mb-1">匹配周期</div>
            <div class="text-xs text-depth-300">每周六 20:00 报名截止 · 21:00 开战</div>
          </div>
        </div>

        <div v-if="warStatus?.status === 'idle'" class="text-center py-4">
          <p class="text-xs text-depth-400 mb-4">宗门等级 ≥ 3 可报名参加宗门战，与实力相近的宗门一决高下</p>
          <button class="btn-gold text-base px-8 py-3 tracking-wider"
                  :class="{ 'opacity-60': signingUp }"
                  :disabled="signingUp"
                  @click="handleSignup">
            {{ signingUp ? '报名中...' : '报名宗门战' }}
          </button>
        </div>

        <div v-else class="text-xs text-depth-400 text-center py-4">
          当前处于{{ statusLabel(warStatus?.status || 'idle') }}阶段
        </div>

        <!-- Season info -->
        <div class="mt-4 pt-4 border-t border-white/[0.04]">
          <div class="text-xs text-depth-500 text-center">
            赛季奖励 · 每月1日结算
          </div>
        </div>
      </div>

      <!-- Leaderboard -->
      <div class="card p-4">
        <h3 class="text-sm font-ink text-gold-400 mb-3 tracking-wider">宗门威望排行</h3>
        <div v-if="leaderboard.length === 0" class="text-xs text-depth-500 text-center py-6">暂无数据</div>
        <div v-else class="space-y-1 max-h-96 overflow-y-auto">
          <div v-for="(s, i) in leaderboard" :key="s.name"
               class="flex items-center justify-between py-2 px-3 rounded text-xs hover:bg-white/[0.02]">
            <div class="flex items-center gap-3 min-w-0">
              <span class="w-5 text-center font-bold"
                    :class="i === 0 ? 'text-gold-400' : i < 3 ? 'text-jade-400' : 'text-depth-500'">
                {{ i + 1 }}
              </span>
              <span class="font-medium text-depth-200 truncate" :class="i === 0 ? 'text-gold-400 font-bold' : ''">
                {{ s.name }}
              </span>
              <span class="px-1.5 py-0.5 rounded bg-jade-400/10 text-jade-400 text-[10px]">Lv.{{ s.level }}</span>
            </div>
            <div class="flex items-center gap-3 shrink-0">
              <span class="text-depth-500 text-[10px]">{{ s.leaderName }}</span>
              <span class="text-gold-400">{{ s.prestige }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Season rewards preview -->
      <div class="card p-4 mt-3">
        <h3 class="text-xs font-ink text-gold-400 mb-2 tracking-wider">赛季奖励</h3>
        <div class="space-y-1 text-[10px] text-depth-400">
          <div>🥇 第1名：灵石×10000 + 彩色技能 + 称号"天下第一宗"</div>
          <div>🥈 第2-3名：灵石×5000 + 红色技能 + 称号"威震四方"</div>
          <div>🥉 第4-10名：灵石×3000 + 金色技能</div>
          <div>🎖️ 参与奖：灵石×500 + 蓝色技能</div>
        </div>
      </div>
    </div>
  </div>
</template>
