<script setup lang="ts">
import { ref, watch } from 'vue'
import { redeemCode } from '../services/gameApi'

const props = defineProps<{
  visible: boolean
}>()

const emit = defineEmits<{
  close: []
}>()

const code = ref('')
const loading = ref(false)
const result = ref<{ success: boolean; message: string; rewards?: any[] } | null>(null)

async function handleRedeem() {
  const trimmed = code.value.trim().toUpperCase()
  if (!trimmed) return

  loading.value = true
  result.value = null

  try {
    const res = await redeemCode(trimmed)
    result.value = {
      success: true,
      message: res.message || '兑换成功',
      rewards: res.data?.rewards || [],
    }
  } catch (err: any) {
    result.value = {
      success: false,
      message: err?.message || err?.msg || '兑换失败，请检查兑换码',
    }
  } finally {
    loading.value = false
  }
}

function handleClose() {
  code.value = ''
  result.value = null
  loading.value = false
  emit('close')
}

// 清空输入时清除错误提示
watch(code, () => {
  if (result.value && !result.value.success) {
    result.value = null
  }
})

function getRewardLabel(reward: any): string {
  if (reward.name === '灵石') return `灵石 ×${reward.quantity}`
  if (reward.type === 'skill') return `功法·${reward.name} ×${reward.quantity}`
  if (reward.type === 'pill') return `丹药·${reward.name} ×${reward.quantity}`
  if (reward.type === 'item') return `道具·${reward.name} ×${reward.quantity}`
  return `${reward.name} ×${reward.quantity}`
}

function getRewardIcon(reward: any): string {
  if (reward.type === 'material') {
    if (reward.name === '灵石') return 'M13 3v18h-2V3h2zM7 7v10h2V7H7zm10 0v10h2V7h-2zM3 11v2h18v-2H3z'
  }
  if (reward.type === 'pill') return 'M10.5 4.5l9 9-6 6-9-9 6-6zM4 20l4-4'
  if (reward.type === 'skill') return 'M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5'
  if (reward.type === 'item') return 'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4'
  return 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z'
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="visible"
      class="fixed inset-0 z-50 flex items-center justify-center p-4"
      style="background: var(--bg-modal-overlay)"
      @click.self="handleClose"
    >
      <div
        class="w-full max-w-md animate-fade-in overflow-hidden rounded-lg border border-white/[0.06]"
        style="background: var(--bg-modal-content); box-shadow: 0 0 40px rgba(110,231,183,0.06), 0 0 80px rgba(10,10,15,0.8);"
        @click.stop
      >
        <!-- Header -->
        <div class="relative flex items-center justify-between px-6 pt-5 pb-3">
          <div class="absolute inset-0 bg-gradient-to-b from-jade-400/[0.03] to-transparent pointer-events-none"></div>
          <h2 class="text-lg font-ink tracking-wider text-jade-300 relative">兑换仙令</h2>
          <button
            class="w-7 h-7 flex items-center justify-center text-depth-400 hover:text-depth-200 rounded hover:bg-white/[0.05] transition-colors"
            @click="handleClose"
          >
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <div class="h-px bg-gradient-to-r from-transparent via-jade-400/10 to-transparent mx-5"></div>

        <!-- Body -->
        <div class="px-6 py-5 space-y-4">
          <!-- Input -->
          <div class="relative">
            <div class="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
              <svg class="w-5 h-5 text-jade-400/40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                <rect x="3" y="11" width="18" height="11" rx="2" stroke-linecap="round"/>
                <path d="M7 11V7a5 5 0 0 1 10 0v4" stroke-linecap="round"/>
              </svg>
            </div>
            <input
              v-model="code"
              type="text"
              class="w-full h-11 pl-10 pr-4 bg-depth-800/60 border border-jade-400/20 rounded-lg text-sm text-depth-100 placeholder-depth-500 outline-none transition-all duration-200 focus:border-jade-400/50 focus:shadow-[0_0_12px_rgba(110,231,183,0.08)]"
              :class="{ 'opacity-60 pointer-events-none': loading }"
              placeholder="请输入兑换码"
              maxlength="32"
              :disabled="loading"
              @keyup.enter="handleRedeem"
            />
          </div>

          <!-- Result -->
          <div
            v-if="result"
            class="rounded-lg p-4 text-sm space-y-2.5"
            :class="result.success ? 'bg-jade-400/06 border border-jade-400/15' : 'bg-red-400/06 border border-red-400/15'"
          >
            <div class="flex items-center gap-2" :class="result.success ? 'text-jade-300' : 'text-red-300'">
              <svg v-if="result.success" class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                <polyline points="22 4 12 14.01 9 11.01"/>
              </svg>
              <svg v-else class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>
              </svg>
              <span class="font-medium">{{ result.message }}</span>
            </div>

            <!-- Rewards list -->
            <div v-if="result.success && result.rewards && result.rewards.length" class="space-y-1.5 pt-1">
              <div class="text-xs text-depth-400 tracking-wider">获得物品：</div>
              <div
                v-for="(reward, i) in result.rewards"
                :key="i"
                class="flex items-center gap-2.5 rounded-md bg-depth-800/60 px-3 py-2 border border-white/[0.03]"
              >
                <svg class="w-4 h-4 shrink-0 text-jade-400/60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                  <path :d="getRewardIcon(reward)"/>
                </svg>
                <span class="text-depth-200">{{ getRewardLabel(reward) }}</span>
              </div>
            </div>
          </div>

          <!-- Submit button -->
          <button
            class="btn-gold w-full h-11 relative overflow-hidden"
            :class="{ 'opacity-60 pointer-events-none': loading || !code.trim() }"
            :disabled="loading || !code.trim()"
            @click="handleRedeem"
          >
            <span v-if="loading" class="flex items-center justify-center gap-2">
              <svg class="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10" stroke-dasharray="32" stroke-dashoffset="32" stroke-linecap="round"/>
              </svg>
              兑换中...
            </span>
            <span v-else class="tracking-wider">兑 换</span>
          </button>
        </div>

        <!-- Footer hint -->
        <div class="px-6 pb-4">
          <p class="text-[11px] text-depth-500 text-center tracking-wider">请输入 GM 发放的兑换仙令以领取奖励</p>
        </div>
      </div>
    </div>
  </Teleport>
</template>
